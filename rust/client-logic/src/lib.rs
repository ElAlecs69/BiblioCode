use serde_json::{json, Map, Value};
use std::collections::HashMap;

fn js_whitespace(c: char) -> bool {
    matches!(
        c,
        '\u{0009}'..='\u{000D}'
            | '\u{0020}'
            | '\u{00A0}'
            | '\u{1680}'
            | '\u{2000}'..='\u{200A}'
            | '\u{2028}'
            | '\u{2029}'
            | '\u{202F}'
            | '\u{205F}'
            | '\u{3000}'
            | '\u{FEFF}'
    )
}

pub fn normalize_answer(value: &str) -> String {
    let mut normalized = String::with_capacity(value.len());
    for c in value.to_lowercase().chars() {
        match c {
            c if js_whitespace(c) || matches!(c, '*' | '·' | '.') => {}
            '²' => normalized.push_str("^2"),
            '³' => normalized.push_str("^3"),
            '⁴' => normalized.push_str("^4"),
            _ => normalized.push(c),
        }
    }
    normalized
}

fn js_min(a: f64, b: f64) -> f64 {
    if a.is_nan() || b.is_nan() {
        f64::NAN
    } else if a == b {
        if a == 0.0 && (a.is_sign_negative() || b.is_sign_negative()) {
            -0.0
        } else {
            a
        }
    } else if a < b {
        a
    } else {
        b
    }
}

fn js_max(a: f64, b: f64) -> f64 {
    if a.is_nan() || b.is_nan() {
        f64::NAN
    } else if a == b {
        if a == 0.0 && (a.is_sign_positive() || b.is_sign_positive()) {
            0.0
        } else {
            a
        }
    } else if a > b {
        a
    } else {
        b
    }
}

fn clamp(value: f64, min: f64, max: f64) -> f64 {
    js_min(max, js_max(min, value))
}

#[no_mangle]
pub extern "C" fn bkt_update(p: f64, correct: u32, guess: f64, learn: f64, slip: f64) -> f64 {
    let post = if correct != 0 {
        p * (1.0 - slip) / (p * (1.0 - slip) + (1.0 - p) * guess)
    } else {
        p * slip / (p * slip + (1.0 - p) * (1.0 - guess))
    };
    clamp(post + (1.0 - post) * learn, 0.01, 0.99)
}

#[no_mangle]
pub extern "C" fn next_half_life(h: f64, n: f64, ok: f64, gap_days: f64) -> f64 {
    if n < 2.0 {
        return h;
    }
    let accuracy = ok / n;
    let spacing = clamp(gap_days / h, 0.0, 1.0);
    if accuracy >= 0.8 {
        js_min(180.0, h * (1.4 + 0.8 * spacing))
    } else if accuracy >= 0.5 {
        js_min(180.0, h * 1.05)
    } else {
        js_max(0.3, h * 0.5)
    }
}

#[no_mangle]
pub extern "C" fn recall_at(h: f64, days: f64) -> f64 {
    2.0_f64.powf(-js_max(0.0, days) / h)
}

#[no_mangle]
pub extern "C" fn days_until_recall(h: f64, target: f64) -> f64 {
    h * (1.0 / target).log2()
}

fn truthy(value: &Value) -> bool {
    match value {
        Value::Null => false,
        Value::Bool(value) => *value,
        Value::Number(value) => value.as_f64().is_some_and(|number| number != 0.0),
        Value::String(value) => !value.is_empty(),
        Value::Array(_) | Value::Object(_) => true,
    }
}

fn number(value: Option<&Value>) -> f64 {
    match value {
        Some(Value::Number(value)) => value.as_f64().unwrap_or(f64::NAN),
        Some(Value::Bool(value)) => f64::from(u8::from(*value)),
        Some(Value::Null) => 0.0,
        Some(Value::String(value)) if value.trim().is_empty() => 0.0,
        Some(Value::String(value)) => value.parse().unwrap_or(f64::NAN),
        Some(Value::Array(values)) if values.is_empty() => 0.0,
        Some(Value::Array(values)) if values.len() == 1 => number(values.first()),
        Some(Value::Array(_)) | Some(Value::Object(_)) | None => f64::NAN,
    }
}

fn field_number(value: &Value, key: &str) -> f64 {
    number(value.get(key))
}

fn median(mut values: Vec<f64>) -> Option<f64> {
    if values.is_empty() {
        return None;
    }
    values.sort_by(|a, b| a.partial_cmp(b).unwrap_or(std::cmp::Ordering::Equal));
    let middle = values.len() / 2;
    Some(if values.len() % 2 == 0 {
        (values[middle - 1] + values[middle]) / 2.0
    } else {
        values[middle]
    })
}

#[derive(Default)]
struct LessonEvents {
    id: Value,
    answers: Vec<Value>,
    hints: usize,
}

struct StudySession {
    at: f64,
    attempts: f64,
    correct: f64,
}

fn event_is_first_try(event: &Value) -> bool {
    event.get("attemptNo") == Some(&json!(1))
}

fn answer_guess(event: &Value) -> f64 {
    match event.get("type").and_then(Value::as_str) {
        Some("mc") => 0.25,
        Some("type") => 0.05,
        Some("order") => 0.1,
        Some("slide") => 0.2,
        _ => 0.2,
    }
}

pub fn lesson_models(input: &Value) -> Value {
    let course_id = input.get("courseId");
    let now = field_number(input, "now");
    let mut lessons = Vec::<LessonEvents>::new();
    let mut lesson_indices = HashMap::<String, usize>::new();

    for event in input
        .get("events")
        .and_then(Value::as_array)
        .into_iter()
        .flatten()
    {
        if event.get("courseId") != course_id {
            continue;
        }
        let Some(lesson_id) = event.get("lessonId").filter(|id| truthy(id)) else {
            continue;
        };
        let key = serde_json::to_string(lesson_id).expect("lesson ID must be serializable");
        let index = *lesson_indices.entry(key).or_insert_with(|| {
            lessons.push(LessonEvents {
                id: lesson_id.clone(),
                ..LessonEvents::default()
            });
            lessons.len() - 1
        });
        match event.get("kind").and_then(Value::as_str) {
            Some("answer") => lessons[index].answers.push(event.clone()),
            Some("hint") => lessons[index].hints += 1,
            _ => {}
        }
    }

    let baseline_samples = lessons
        .iter()
        .flat_map(|lesson| &lesson.answers)
        .filter(|answer| {
            event_is_first_try(answer)
                && answer.get("correct").is_some_and(truthy)
                && field_number(answer, "responseMs") > 300.0
        })
        .map(|answer| field_number(answer, "responseMs"))
        .collect::<Vec<_>>();
    let baseline = (baseline_samples.len() >= 8)
        .then(|| median(baseline_samples))
        .flatten();
    let mut output = Vec::new();

    for lesson in lessons {
        let mut answers = lesson.answers;
        answers.sort_by(|a, b| {
            field_number(a, "at")
                .partial_cmp(&field_number(b, "at"))
                .unwrap_or(std::cmp::Ordering::Equal)
        });
        let first = answers
            .iter()
            .filter(|answer| event_is_first_try(answer))
            .collect::<Vec<_>>();
        if first.is_empty() {
            continue;
        }

        let mut know = 0.3;
        for answer in &first {
            know = bkt_update(
                know,
                u32::from(answer.get("correct").is_some_and(truthy)),
                answer_guess(answer),
                0.12,
                0.1,
            );
        }

        let mut sessions = Vec::<StudySession>::new();
        let mut session_indices = HashMap::<String, usize>::new();
        for answer in &first {
            let at = field_number(answer, "at");
            let session_key = answer
                .get("sessionId")
                .filter(|value| truthy(value))
                .map(|value| serde_json::to_string(value).expect("session ID must be serializable"))
                .unwrap_or_else(|| format!("s{}", (at / 3_600_000.0).floor()));
            let index = *session_indices.entry(session_key).or_insert_with(|| {
                sessions.push(StudySession {
                    at,
                    attempts: 0.0,
                    correct: 0.0,
                });
                sessions.len() - 1
            });
            let session = &mut sessions[index];
            session.at = js_max(session.at, at);
            session.attempts += 1.0;
            if answer.get("correct").is_some_and(truthy) {
                session.correct += 1.0;
            }
        }
        sessions.sort_by(|a, b| a.at.partial_cmp(&b.at).unwrap_or(std::cmp::Ordering::Equal));
        let mut half_life = 1.5;
        let mut previous_at = None;
        for session in sessions {
            let gap_days =
                previous_at.map_or(0.0, |previous| (session.at - previous) / 86_400_000.0);
            half_life = next_half_life(half_life, session.attempts, session.correct, gap_days);
            previous_at = Some(session.at);
        }

        let last_at = field_number(first[first.len() - 1], "at");
        let age_days = js_max(0.0, (now - last_at) / 86_400_000.0);
        let recall = recall_at(half_life, age_days);
        let due_at = last_at + days_until_recall(half_life, 0.7) * 86_400_000.0;
        let correct_times = first
            .iter()
            .filter(|answer| {
                answer.get("correct").is_some_and(truthy)
                    && field_number(answer, "responseMs") > 300.0
            })
            .map(|answer| field_number(answer, "responseMs"))
            .collect::<Vec<_>>();
        let own_median = median(correct_times.clone());
        let ratio = match (baseline, own_median) {
            (Some(baseline), Some(own_median)) if correct_times.len() >= 3 && baseline != 0.0 => {
                Some(own_median / baseline)
            }
            _ => None,
        };
        let fluency = ratio.map_or(1.0, |ratio| clamp(1.0 - (ratio - 1.0) / 1.5, 0.0, 1.0));

        let mut trend = 0.0;
        if first.len() >= 8 {
            let previous = &first[first.len().saturating_sub(12)..first.len() - 6];
            let recent = &first[first.len() - 6..];
            if previous.len() >= 3 {
                let recent_rate = recent
                    .iter()
                    .filter(|answer| answer.get("correct").is_some_and(truthy))
                    .count() as f64
                    / recent.len() as f64;
                let previous_rate = previous
                    .iter()
                    .filter(|answer| answer.get("correct").is_some_and(truthy))
                    .count() as f64
                    / previous.len() as f64;
                trend = clamp(recent_rate - previous_rate, -1.0, 1.0);
            }
        }

        let evidence = first.len();
        let correct_count = first
            .iter()
            .filter(|answer| answer.get("correct").is_some_and(truthy))
            .count();
        let confidence = evidence as f64 / (evidence as f64 + 5.0);
        let hint_rate = clamp(
            lesson.hints as f64 / (answers.len().max(1) as f64) * 2.0,
            0.0,
            1.0,
        );
        let strength = know * recall;
        let overdue = if now > due_at {
            clamp((now - due_at) / (half_life * 86_400_000.0), 0.0, 1.0)
        } else {
            0.0
        };
        let weakness_parts = [
            ("errors", 0.5 * (1.0 - know)),
            ("forgetting", 0.5 * (1.0 - recall) * know + 0.08 * overdue),
            ("slow", 0.14 * (1.0 - fluency)),
            ("hints", 0.1 * hint_rate),
            ("declining", 0.1 * js_max(0.0, -trend)),
            ("unsure", 0.08 * (1.0 - confidence)),
        ];
        let weakness = weakness_parts
            .iter()
            .skip(1)
            .fold(&weakness_parts[0], |best, part| {
                if part.1 > best.1 {
                    part
                } else {
                    best
                }
            })
            .0;
        let priority = clamp(
            0.5 * (1.0 - strength)
                + 0.14 * (1.0 - fluency)
                + 0.1 * hint_rate
                + 0.1 * js_max(0.0, -trend)
                + 0.08 * (1.0 - confidence)
                + 0.08 * overdue,
            0.0,
            1.0,
        );
        let average_ms = median(
            first
                .iter()
                .map(|answer| field_number(answer, "responseMs"))
                .collect(),
        )
        .filter(|value| value.is_finite())
        .map_or(0.0, f64::round);

        output.push(json!({
            "lessonId": lesson.id,
            "know": know,
            "halfLifeDays": half_life,
            "recall": recall,
            "strength": strength,
            "dueAt": due_at,
            "due": now >= due_at,
            "fluency": fluency,
            "trend": trend,
            "confidence": confidence,
            "hintRate": hint_rate,
            "evidence": evidence,
            "firstTryRate": correct_count as f64 / evidence as f64,
            "avgMs": average_ms,
            "lastAt": last_at,
            "priority": priority,
            "weakness": weakness,
        }));
    }
    Value::Array(output)
}

struct TopicGroup {
    node_id: Value,
    title: Value,
    subject_id: Value,
    subject_name: Value,
    lesson_ids: Vec<Value>,
    models: Vec<Value>,
}

fn lesson_models_for_course(input: &Value) -> Value {
    lesson_models(&json!({
        "events": input.get("events").cloned().unwrap_or_else(|| json!([])),
        "courseId": input["course"]["id"],
        "now": input.get("now").cloned().unwrap_or(Value::Null)
    }))
}

pub fn build_topics(input: &Value) -> Value {
    let course = &input["course"];
    let bank = &input["bank"];
    let mut locations = HashMap::<String, (Value, Value, Value, Value)>::new();
    for unit in course
        .get("units")
        .and_then(Value::as_array)
        .into_iter()
        .flatten()
    {
        for node in unit
            .get("nodes")
            .and_then(Value::as_array)
            .into_iter()
            .flatten()
        {
            if matches!(
                node.get("kind").and_then(Value::as_str),
                Some("boss" | "intro")
            ) {
                continue;
            }
            let ids = node
                .get("lessons")
                .and_then(Value::as_array)
                .cloned()
                .unwrap_or_else(|| vec![node.get("lessonId").cloned().unwrap_or(Value::Null)]);
            for lesson_id in ids.into_iter().filter(truthy) {
                let lesson_key =
                    serde_json::to_string(&lesson_id).expect("lesson ID must be serializable");
                if locations.contains_key(&lesson_key) {
                    continue;
                }
                let title = node
                    .get("title")
                    .filter(|value| truthy(value))
                    .or_else(|| unit.get("title"))
                    .cloned()
                    .unwrap_or(Value::Null);
                let subject_id = unit
                    .get("subjectId")
                    .filter(|value| truthy(value))
                    .or_else(|| unit.get("id"))
                    .cloned()
                    .unwrap_or(Value::Null);
                let subject_name = unit
                    .get("subjectName")
                    .filter(|value| truthy(value))
                    .cloned()
                    .unwrap_or_else(|| json!(""));
                locations.insert(
                    lesson_key,
                    (
                        node.get("id").cloned().unwrap_or(Value::Null),
                        title,
                        subject_id,
                        subject_name,
                    ),
                );
            }
        }
    }

    let models = lesson_models_for_course(input);
    let mut groups = Vec::<TopicGroup>::new();
    let mut group_indices = HashMap::<String, usize>::new();
    for model in models.as_array().into_iter().flatten() {
        let Some(lesson_id) = model.get("lessonId") else {
            continue;
        };
        let lesson_key = serde_json::to_string(lesson_id).expect("lesson ID must be serializable");
        let Some((node_id, title, subject_id, subject_name)) = locations.get(&lesson_key) else {
            continue;
        };
        let bank_key = lesson_id
            .as_str()
            .map(str::to_owned)
            .unwrap_or_else(|| lesson_id.to_string());
        if !bank
            .get(&bank_key)
            .and_then(Value::as_array)
            .is_some_and(|exercises| !exercises.is_empty())
        {
            continue;
        }

        let node_key = serde_json::to_string(node_id).expect("node ID must be serializable");
        let index = *group_indices.entry(node_key).or_insert_with(|| {
            groups.push(TopicGroup {
                node_id: node_id.clone(),
                title: title.clone(),
                subject_id: subject_id.clone(),
                subject_name: subject_name.clone(),
                lesson_ids: Vec::new(),
                models: Vec::new(),
            });
            groups.len() - 1
        });
        groups[index].lesson_ids.push(lesson_id.clone());
        groups[index].models.push(model.clone());
    }

    let mut topics = groups
        .into_iter()
        .map(|group| {
            let weights = group
                .models
                .iter()
                .map(|model| field_number(model, "confidence") + 0.1)
                .collect::<Vec<_>>();
            let weight_sum = weights.iter().sum::<f64>();
            let average = |key: &str| {
                group
                    .models
                    .iter()
                    .zip(&weights)
                    .map(|(model, weight)| field_number(model, key) * weight)
                    .sum::<f64>()
                    / weight_sum
            };
            let worst = group
                .models
                .iter()
                .skip(1)
                .fold(&group.models[0], |best, model| {
                    if field_number(model, "priority") > field_number(best, "priority") {
                        model
                    } else {
                        best
                    }
                });
            let title = group
                .title
                .as_str()
                .unwrap_or_default()
                .split(" · Lección")
                .next()
                .unwrap_or_default();
            let due_at = group
                .models
                .iter()
                .map(|model| field_number(model, "dueAt"))
                .reduce(js_min)
                .unwrap_or(f64::NAN);
            let last_at = group
                .models
                .iter()
                .map(|model| field_number(model, "lastAt"))
                .reduce(js_max)
                .unwrap_or(f64::NAN);
            let evidence = group
                .models
                .iter()
                .map(|model| model["evidence"].as_u64().unwrap_or(0))
                .sum::<u64>();
            json!({
                "nodeId": group.node_id,
                "title": title,
                "subjectId": group.subject_id,
                "subjectName": group.subject_name,
                "lessonIds": group.lesson_ids,
                "strength": average("strength"),
                "recall": average("recall"),
                "know": average("know"),
                "fluency": average("fluency"),
                "firstTryRate": average("firstTryRate"),
                "trend": average("trend"),
                "confidence": average("confidence"),
                "evidence": evidence,
                "avgMs": average("avgMs").round(),
                "dueAt": due_at,
                "due": group.models.iter().any(|model| model["due"].as_bool().unwrap_or(false)),
                "priority": worst["priority"],
                "weakness": worst["weakness"],
                "lastAt": last_at
            })
        })
        .collect::<Vec<_>>();
    topics.sort_by(|a, b| {
        field_number(b, "priority")
            .partial_cmp(&field_number(a, "priority"))
            .unwrap_or(std::cmp::Ordering::Equal)
            .then_with(|| {
                field_number(a, "lastAt")
                    .partial_cmp(&field_number(b, "lastAt"))
                    .unwrap_or(std::cmp::Ordering::Equal)
            })
    });
    Value::Array(topics)
}

pub fn summarize(input: &Value) -> Value {
    let models = lesson_models_for_course(input)
        .as_array()
        .cloned()
        .unwrap_or_default()
        .into_iter()
        .filter(|model| model["evidence"].as_u64().unwrap_or(0) >= 2)
        .collect::<Vec<_>>();
    if models.is_empty() {
        return json!({"lessons":0,"retainedNow":null,"retainedIn7":null,"due":0});
    }
    let mean = |measure: &dyn Fn(&Value) -> f64| {
        models.iter().map(measure).sum::<f64>() / models.len() as f64
    };
    let now = field_number(input, "now");
    let retained_now = mean(&|model| field_number(model, "strength"));
    let retained_in_7 = mean(&|model| {
        field_number(model, "know")
            * recall_at(
                field_number(model, "halfLifeDays"),
                (now - field_number(model, "lastAt")) / 86_400_000.0 + 7.0,
            )
    });
    let due = models
        .iter()
        .filter(|model| model["due"].as_bool().unwrap_or(false))
        .count();
    json!({
        "lessons": models.len(),
        "retainedNow": retained_now,
        "retainedIn7": retained_in_7,
        "due": due
    })
}

#[derive(Default)]
struct ExerciseStats {
    attempts: f64,
    first_wrong: f64,
    wrong: f64,
    last_at: f64,
}

fn id_key(value: &Value) -> String {
    serde_json::to_string(value).expect("IDs must be serializable")
}

fn js_property_key(value: &Value) -> String {
    match value {
        Value::String(value) => value.clone(),
        Value::Null => "null".to_owned(),
        Value::Array(values) => values
            .iter()
            .map(|value| {
                if value.is_null() {
                    String::new()
                } else {
                    js_property_key(value)
                }
            })
            .collect::<Vec<_>>()
            .join(","),
        Value::Object(_) => "[object Object]".to_owned(),
        _ => value.to_string(),
    }
}

fn exercise_stats(events: &[Value], course_id: &Value) -> HashMap<String, ExerciseStats> {
    let mut stats = HashMap::new();
    for event in events {
        if event.get("kind").and_then(Value::as_str) != Some("answer")
            || event.get("courseId") != Some(course_id)
        {
            continue;
        }
        let Some(exercise_id) = event.get("exerciseId").filter(|value| truthy(value)) else {
            continue;
        };
        let entry = stats
            .entry(id_key(exercise_id))
            .or_insert_with(ExerciseStats::default);
        entry.attempts += 1.0;
        if event.get("attemptNo") == Some(&json!(1)) && !event.get("correct").is_some_and(truthy) {
            entry.first_wrong += 1.0;
        }
        entry.last_at = js_max(entry.last_at, {
            let at = event.get("at").filter(|value| truthy(value));
            if at.is_some() {
                number(at)
            } else {
                0.0
            }
        });
    }
    stats
}

fn exercise_risk(stats: Option<&ExerciseStats>, now: f64) -> f64 {
    let Some(stats) = stats else {
        return 0.5;
    };
    clamp(
        (stats.first_wrong + 0.5) / (stats.attempts + 1.0) * 0.75
            + clamp((now - stats.last_at) / 86_400_000.0 / 7.0, 0.0, 1.0) * 0.25,
        0.0,
        1.0,
    )
}

fn random_unit(state: &mut u64) -> f64 {
    *state ^= *state << 13;
    *state ^= *state >> 7;
    *state ^= *state << 17;
    (*state >> 11) as f64 / (1_u64 << 53) as f64
}

fn exercise_items(
    lesson_id: &Value,
    bank: &Value,
    stats: &HashMap<String, ExerciseStats>,
    now: f64,
    random_state: &mut u64,
) -> Vec<Value> {
    let Some(exercises) = bank
        .get(js_property_key(lesson_id))
        .and_then(Value::as_array)
    else {
        return Vec::new();
    };
    exercises
        .iter()
        .enumerate()
        .map(|(index, exercise)| {
            let generated_id = json!(format!("{}:{index}", js_property_key(lesson_id)));
            let exercise_id = exercise
                .get("exerciseId")
                .filter(|value| truthy(value))
                .cloned()
                .unwrap_or(generated_id);
            let jitter = random_unit(random_state) * 0.02;
            let risk = exercise_risk(stats.get(&id_key(&exercise_id)), now) + jitter;
            let mut item = exercise.as_object().cloned().unwrap_or_default();
            item.insert("_lessonId".to_owned(), lesson_id.clone());
            item.insert("_exerciseIndex".to_owned(), json!(index));
            item.insert("_exerciseId".to_owned(), exercise_id);
            item.insert("_risk".to_owned(), json!(risk));
            Value::Object(item)
        })
        .collect()
}

pub fn compose_session(input: &Value) -> Value {
    let course = &input["course"];
    let bank = &input["bank"];
    let course_id = &course["id"];
    let events = input
        .get("events")
        .and_then(Value::as_array)
        .map(Vec::as_slice)
        .unwrap_or_default();
    let now = field_number(input, "now");
    let size = field_number(input, "size").max(0.0).floor() as usize;
    if size == 0 {
        return json!([]);
    }

    let mut playable = HashMap::<String, Value>::new();
    for unit in course
        .get("units")
        .and_then(Value::as_array)
        .into_iter()
        .flatten()
    {
        for node in unit
            .get("nodes")
            .and_then(Value::as_array)
            .into_iter()
            .flatten()
        {
            if matches!(
                node.get("kind").and_then(Value::as_str),
                Some("boss" | "intro")
            ) {
                continue;
            }
            let ids = node
                .get("lessons")
                .and_then(Value::as_array)
                .cloned()
                .unwrap_or_else(|| vec![node.get("lessonId").cloned().unwrap_or(Value::Null)]);
            for lesson_id in ids.into_iter().filter(truthy) {
                let key = id_key(&lesson_id);
                let has_exercises = bank
                    .get(js_property_key(&lesson_id))
                    .and_then(Value::as_array)
                    .is_some_and(|exercises| !exercises.is_empty());
                if has_exercises {
                    playable.entry(key).or_insert(lesson_id);
                }
            }
        }
    }

    let models = lesson_models_for_course(input)
        .as_array()
        .cloned()
        .unwrap_or_default();
    let models_by_id = models
        .iter()
        .filter_map(|model| {
            model
                .get("lessonId")
                .map(|lesson_id| (id_key(lesson_id), model.clone()))
        })
        .collect::<HashMap<_, _>>();
    let mut ranked = models
        .iter()
        .filter(|model| {
            model["evidence"].as_u64().unwrap_or(0) >= 2
                && model
                    .get("lessonId")
                    .is_some_and(|lesson_id| playable.contains_key(&id_key(lesson_id)))
        })
        .cloned()
        .collect::<Vec<_>>();
    ranked.sort_by(|a, b| {
        field_number(b, "priority")
            .partial_cmp(&field_number(a, "priority"))
            .unwrap_or(std::cmp::Ordering::Equal)
    });

    let weak = ranked
        .iter()
        .filter(|model| field_number(model, "priority") >= 0.36)
        .take(4)
        .map(|model| model["lessonId"].clone())
        .collect::<Vec<_>>();
    let weak_ids = weak
        .iter()
        .map(id_key)
        .collect::<std::collections::HashSet<_>>();
    let due = ranked
        .iter()
        .filter(|model| {
            model["due"].as_bool().unwrap_or(false)
                && !weak_ids.contains(&id_key(&model["lessonId"]))
        })
        .take(3)
        .map(|model| model["lessonId"].clone())
        .collect::<Vec<_>>();

    let completed = input.get("completed").unwrap_or(&Value::Null);
    let lesson_ids = input
        .get("lessonIds")
        .and_then(Value::as_array)
        .cloned()
        .unwrap_or_default();
    let explore = lesson_ids
        .iter()
        .filter(|lesson_id| {
            let key = id_key(lesson_id);
            playable.contains_key(&key)
                && completed
                    .get(js_property_key(lesson_id))
                    .is_some_and(truthy)
                && models_by_id
                    .get(&key)
                    .map_or(0, |model| model["evidence"].as_u64().unwrap_or(0))
                    < 5
                && !weak_ids.contains(&key)
        })
        .take(3)
        .cloned()
        .collect::<Vec<_>>();

    let weak_count = (size as f64 * 0.6 + 0.5).floor() as usize;
    let due_count = (size as f64 * 0.25 + 0.5).floor() as usize;
    let mut quotas = [
        ("weak", weak, weak_count),
        ("due", due, due_count),
        (
            "explore",
            explore,
            size.saturating_sub(weak_count.saturating_add(due_count)),
        ),
    ];
    let available = quotas
        .iter()
        .enumerate()
        .filter(|(_, (_, lessons, _))| !lessons.is_empty())
        .map(|(index, _)| index)
        .collect::<Vec<_>>();
    if available.is_empty() {
        return json!([]);
    }
    let spare = quotas
        .iter()
        .filter(|(_, lessons, _)| lessons.is_empty())
        .map(|(_, _, count)| *count)
        .sum::<usize>();
    quotas[available[0]].2 += spare;

    let stats = exercise_stats(events, course_id);
    let mut random_state = field_number(input, "randomSeed").to_bits();
    if random_state == 0 {
        random_state = 0x9e37_79b9_7f4a_7c15;
    }
    let mut chosen = Vec::<Value>::new();
    let mut used = std::collections::HashSet::<String>::new();
    for (kind, lessons, count) in quotas.iter().filter(|(_, lessons, _)| !lessons.is_empty()) {
        let mut lists = lessons
            .iter()
            .map(|lesson_id| exercise_items(lesson_id, bank, &stats, now, &mut random_state))
            .collect::<Vec<_>>();
        for list in &mut lists {
            list.sort_by(|a, b| {
                field_number(b, "_risk")
                    .partial_cmp(&field_number(a, "_risk"))
                    .unwrap_or(std::cmp::Ordering::Equal)
            });
        }
        let mut taken = 0;
        for _ in 0..50 {
            if taken >= *count {
                break;
            }
            let mut progressed = false;
            for list in &lists {
                if taken >= *count {
                    break;
                }
                let Some(item) = list
                    .iter()
                    .find(|item| !used.contains(&id_key(&item["_exerciseId"])))
                else {
                    continue;
                };
                let mut item = item.clone();
                used.insert(id_key(&item["_exerciseId"]));
                item.as_object_mut()
                    .expect("exercise item is an object")
                    .insert("_why".to_owned(), json!(kind));
                chosen.push(item);
                taken += 1;
                progressed = true;
            }
            if !progressed {
                break;
            }
            for list in &mut lists {
                list.retain(|item| !used.contains(&id_key(&item["_exerciseId"])));
            }
        }
    }

    if chosen.len() < size {
        let mut rest = Vec::new();
        for lesson_id in &lesson_ids {
            let key = id_key(lesson_id);
            if !playable.contains_key(&key)
                || (!completed
                    .get(js_property_key(lesson_id))
                    .is_some_and(truthy)
                    && !models_by_id.contains_key(&key))
            {
                continue;
            }
            for mut item in exercise_items(lesson_id, bank, &stats, now, &mut random_state) {
                if !used.contains(&id_key(&item["_exerciseId"])) {
                    item.as_object_mut()
                        .expect("exercise item is an object")
                        .insert("_why".to_owned(), json!("fill"));
                    rest.push(item);
                }
            }
        }
        rest.sort_by(|a, b| {
            field_number(b, "_risk")
                .partial_cmp(&field_number(a, "_risk"))
                .unwrap_or(std::cmp::Ordering::Equal)
        });
        for item in rest {
            if chosen.len() >= size {
                break;
            }
            used.insert(id_key(&item["_exerciseId"]));
            chosen.push(item);
        }
    }
    chosen.truncate(size);
    Value::Array(chosen)
}

fn clean_id(value: Option<&Value>) -> String {
    let Some(value) = value.filter(|value| truthy(value)) else {
        return String::new();
    };
    let value = match value {
        Value::String(value) => value.clone(),
        _ => js_property_key(value),
    };
    value.chars().take(180).collect()
}

fn empty_lesson_rollup() -> Value {
    json!({
        "attempts":0,"correct":0,"wrong":0,"firstTryAttempts":0,"firstTryCorrect":0,"hints":0,
        "totalResponseMs":0,"responseSamples":0,"totalLessonDurationMs":0,"lessonDurationSamples":0,
        "uniqueExercises":[],"completedSessions":0,"practiceSessions":0,"lessonSessions":0,
        "lastAt":null,"lastCompletedAt":null,"recent":[]
    })
}

fn empty_program_rollup() -> Value {
    json!({"attempts":0,"correct":0,"wrong":0,"hints":0,"completedLessons":0,"lastAt":null})
}

fn add_count(object: &mut Map<String, Value>, key: &str, amount: u64) {
    let current = object.get(key).and_then(Value::as_u64).unwrap_or(0);
    object.insert(key.to_owned(), json!(current + amount));
}

fn update_latest(object: &mut Map<String, Value>, key: &str, value: f64) {
    let current = object
        .get(key)
        .map(|current| number(Some(current)))
        .filter(|current| *current != 0.0)
        .unwrap_or(0.0);
    object.insert(key.to_owned(), json!(js_max(current, value)));
}

fn rollup_event(lesson: &mut Value, mut program: Option<&mut Value>, event: &Value, now: f64) {
    let Some(lesson) = lesson.as_object_mut() else {
        return;
    };
    let at_value = event.get("at").filter(|value| truthy(value));
    let at = if at_value.is_some() {
        number(at_value)
    } else {
        now
    };
    update_latest(lesson, "lastAt", at);
    if let Some(program) = program.as_deref_mut().and_then(Value::as_object_mut) {
        update_latest(program, "lastAt", at);
    }

    match event.get("kind").and_then(Value::as_str) {
        Some("answer") => {
            add_count(lesson, "attempts", 1);
            let correct = event.get("correct").is_some_and(truthy);
            add_count(lesson, if correct { "correct" } else { "wrong" }, 1);
            if let Some(program) = program.as_deref_mut().and_then(Value::as_object_mut) {
                add_count(program, "attempts", 1);
                add_count(program, if correct { "correct" } else { "wrong" }, 1);
            }
            if number(event.get("attemptNo")) == 1.0 {
                add_count(lesson, "firstTryAttempts", 1);
                if correct {
                    add_count(lesson, "firstTryCorrect", 1);
                }
            }
            let response_ms = number(event.get("responseMs"));
            let response_ms = if !response_ms.is_nan() && response_ms != 0.0 {
                clamp(response_ms, 0.0, 600_000.0)
            } else {
                0.0
            };
            let total = lesson
                .get("totalResponseMs")
                .and_then(Value::as_f64)
                .unwrap_or(0.0);
            lesson.insert("totalResponseMs".to_owned(), json!(total + response_ms));
            add_count(lesson, "responseSamples", 1);

            let exercise_id = clean_id(event.get("exerciseId"));
            if !exercise_id.is_empty() {
                let unique = lesson
                    .entry("uniqueExercises")
                    .or_insert_with(|| json!([]))
                    .as_array_mut();
                if let Some(unique) = unique {
                    if !unique
                        .iter()
                        .any(|existing| existing.as_str() == Some(&exercise_id))
                    {
                        unique.push(json!(exercise_id));
                        if unique.len() > 500 {
                            unique.remove(0);
                        }
                    }
                }
            }

            let attempt_no = number(event.get("attemptNo"));
            let attempt_no = if attempt_no.is_finite() && attempt_no != 0.0 {
                js_max(1.0, attempt_no)
            } else {
                1.0
            };
            let recent = lesson
                .entry("recent")
                .or_insert_with(|| json!([]))
                .as_array_mut();
            if let Some(recent) = recent {
                recent.push(json!({
                    "at":at,
                    "correct":correct,
                    "attemptNo":attempt_no,
                    "responseMs":response_ms,
                    "mode":if event.get("mode").and_then(Value::as_str) == Some("practice") {"practice"} else {"lesson"}
                }));
                if recent.len() > 60 {
                    recent.remove(0);
                }
            }
        }
        Some("hint") => {
            add_count(lesson, "hints", 1);
            if let Some(program) = program.as_deref_mut().and_then(Value::as_object_mut) {
                add_count(program, "hints", 1);
            }
        }
        Some("lesson_completed") => {
            add_count(lesson, "completedSessions", 1);
            let practice = event.get("mode").and_then(Value::as_str) == Some("practice");
            if practice {
                add_count(lesson, "practiceSessions", 1);
            } else {
                add_count(lesson, "lessonSessions", 1);
                if let Some(program) = program.as_mut().and_then(|program| program.as_object_mut())
                {
                    add_count(program, "completedLessons", 1);
                }
            }
            let duration = number(event.get("durationMs"));
            let duration = if !duration.is_nan() && duration != 0.0 {
                clamp(duration, 0.0, 7_200_000.0)
            } else {
                0.0
            };
            if duration > 0.0 {
                let total = lesson
                    .get("totalLessonDurationMs")
                    .and_then(Value::as_f64)
                    .unwrap_or(0.0);
                lesson.insert("totalLessonDurationMs".to_owned(), json!(total + duration));
                add_count(lesson, "lessonDurationSamples", 1);
            }
            update_latest(lesson, "lastCompletedAt", at);
        }
        _ => {}
    }
}

pub fn apply_learning_event(input: &Value) -> Value {
    let event = &input["event"];
    if clean_id(event.get("lessonId")).is_empty() || clean_id(event.get("courseId")).is_empty() {
        return json!({
            "lesson":input.get("lesson").cloned().unwrap_or_else(empty_lesson_rollup),
            "program":input.get("program").cloned().unwrap_or_else(empty_program_rollup)
        });
    }
    let mut lesson = input
        .get("lesson")
        .cloned()
        .unwrap_or_else(empty_lesson_rollup);
    let update_program = input
        .get("updateProgram")
        .and_then(Value::as_bool)
        .unwrap_or(true);
    let mut program = input
        .get("program")
        .cloned()
        .unwrap_or_else(empty_program_rollup);
    rollup_event(
        &mut lesson,
        update_program.then_some(&mut program),
        event,
        field_number(input, "now"),
    );
    json!({"lesson":lesson,"program":program})
}

pub fn rebuild_learning_rollups(input: &Value) -> Value {
    let events = input
        .get("events")
        .and_then(Value::as_array)
        .cloned()
        .unwrap_or_default();
    let now = field_number(input, "now");
    let update_program = input
        .get("updateProgram")
        .and_then(Value::as_bool)
        .unwrap_or(true);
    let mut lesson_stats = Value::Object(Map::new());
    let mut programs = input
        .get("programs")
        .filter(|value| value.is_object())
        .cloned()
        .unwrap_or_else(|| Value::Object(Map::new()));

    for event in events {
        let lesson_id = clean_id(event.get("lessonId"));
        let course_id = clean_id(event.get("courseId"));
        if lesson_id.is_empty() || course_id.is_empty() {
            continue;
        }
        let key = format!("{course_id}::{lesson_id}");
        let mut lesson = lesson_stats
            .get(&key)
            .cloned()
            .unwrap_or_else(empty_lesson_rollup);
        let mut program = programs
            .get(&course_id)
            .cloned()
            .unwrap_or_else(empty_program_rollup);
        let mut migrated_event = event.clone();
        if migrated_event.get("kind").and_then(Value::as_str) == Some("lesson_completed")
            && migrated_event.get("mode").and_then(Value::as_str) == Some("practice")
        {
            migrated_event["durationMs"] = json!(0);
        }
        rollup_event(
            &mut lesson,
            update_program.then_some(&mut program),
            &migrated_event,
            now,
        );
        lesson_stats[key] = lesson;
        if update_program {
            programs[course_id] = program;
        }
    }
    json!({"lessonStats":lesson_stats,"programs":programs})
}

pub fn lesson_statistics(input: &Value) -> Value {
    let stats = input.get("stats").unwrap_or(&Value::Null);
    let course_id = input.get("courseId").cloned().unwrap_or(Value::Null);
    let lesson_id = input.get("lessonId").cloned().unwrap_or(Value::Null);
    let now = field_number(input, "now");
    let attempts = stats["attempts"].as_u64().unwrap_or(0);
    let correct = stats["correct"].as_u64().unwrap_or(0);
    let wrong = stats["wrong"].as_u64().unwrap_or(0);
    let first_attempts = stats["firstTryAttempts"].as_u64().unwrap_or(0);
    let first_correct = stats["firstTryCorrect"].as_u64().unwrap_or(0);
    let hints = stats["hints"].as_u64().unwrap_or(0);
    let response_samples = stats["responseSamples"].as_u64().unwrap_or(0);
    let duration_samples = stats["lessonDurationSamples"].as_u64().unwrap_or(0);
    let first_accuracy = (first_attempts > 0)
        .then(|| (first_correct as f64 / first_attempts as f64 * 100.0).round());
    let retry_count = attempts.saturating_sub(first_attempts);
    let retry_rate = if attempts > 0 {
        (retry_count as f64 / attempts as f64 * 100.0).round()
    } else {
        0.0
    };
    let accuracy = (attempts > 0).then(|| (correct as f64 / attempts as f64 * 100.0).round());
    let average_response = if response_samples > 0 {
        (field_number(stats, "totalResponseMs") / response_samples as f64).round()
    } else {
        0.0
    };
    let average_duration = if duration_samples > 0 {
        (field_number(stats, "totalLessonDurationMs") / duration_samples as f64).round()
    } else {
        0.0
    };
    let last_at = field_number(stats, "lastAt");
    let last_at = if truthy(&stats["lastAt"]) {
        last_at
    } else {
        0.0
    };
    let age_days = (last_at != 0.0).then(|| js_max(0.0, (now - last_at) / 86_400_000.0));
    let interval_days = first_accuracy.map_or(3.0, |accuracy| {
        if accuracy < 55.0 {
            1.0
        } else if accuracy < 70.0 {
            2.0
        } else if accuracy < 85.0 {
            4.0
        } else if accuracy < 93.0 {
            7.0
        } else {
            14.0
        }
    });
    let due_at = (last_at != 0.0).then_some(last_at + interval_days * 86_400_000.0);
    let overdue = due_at.is_some_and(|due_at| due_at <= now);
    let retry_rate_number = retry_rate / 100.0;
    let hint_rate = if attempts > 0 {
        js_min(1.0, hints as f64 / attempts as f64)
    } else {
        0.0
    };
    let error_rate = first_accuracy.map_or(0.5, |accuracy| 1.0 - accuracy / 100.0);
    let age_boost = age_days.map_or(0.0, |age| {
        clamp(age / js_max(interval_days, 1.0), 0.0, 1.0) * 0.18
    });
    let data_boost = if first_attempts < 3 { 0.04 } else { 0.0 };
    let priority = clamp(
        error_rate * 0.58 + retry_rate_number * 0.18 + hint_rate * 0.08 + age_boost + data_boost,
        0.0,
        1.0,
    );
    let reason = if first_accuracy.is_some_and(|accuracy| accuracy < 65.0) {
        "Hubo varios errores al primer intento"
    } else if retry_rate >= 25.0 {
        "Algunos ejercicios necesitaron varios intentos"
    } else if overdue {
        "Ha pasado el intervalo recomendado para repasar"
    } else if hints > 0 {
        "Conviene reforzar la práctica independiente"
    } else {
        "Repaso de mantenimiento"
    };
    json!({
        "courseId":course_id,
        "lessonId":lesson_id,
        "attempts":attempts,
        "correct":correct,
        "wrong":wrong,
        "firstTryAttempts":first_attempts,
        "firstTryCorrect":first_correct,
        "firstTryAccuracy":first_accuracy,
        "accuracy":accuracy,
        "retryCount":retry_count,
        "retryRate":retry_rate,
        "hints":hints,
        "uniqueExercises":stats["uniqueExercises"].as_array().map_or(0,Vec::len),
        "averageResponseMs":average_response,
        "averageLessonDurationMs":average_duration,
        "totalLessonDurationMs":field_number(stats, "totalLessonDurationMs"),
        "lessonDurationSamples":duration_samples,
        "lastAt":if last_at == 0.0 {Value::Null} else {json!(last_at)},
        "lastCompletedAt":stats["lastCompletedAt"].clone(),
        "completedSessions":stats["completedSessions"].as_u64().unwrap_or(0),
        "lessonSessions":stats["lessonSessions"].as_u64().unwrap_or(0),
        "practiceSessions":stats["practiceSessions"].as_u64().unwrap_or(0),
        "ageDays":age_days.map(|age| age.floor()),
        "reviewDueAt":due_at,
        "overdue":overdue,
        "priority":priority,
        "reason":reason,
        "recent":stats["recent"].as_array().map(|recent| recent.iter().rev().take(10).cloned().collect::<Vec<_>>()).map(|mut recent| {recent.reverse(); recent}).unwrap_or_default()
    })
}

fn strict_equal(left: &Value, right: &Value) -> bool {
    match (left, right) {
        (Value::Null, Value::Null) => true,
        (Value::Bool(left), Value::Bool(right)) => left == right,
        (Value::String(left), Value::String(right)) => left == right,
        (Value::Number(left), Value::Number(right)) => {
            left.as_f64().unwrap_or(f64::NAN) == right.as_f64().unwrap_or(f64::NAN)
        }
        _ => false,
    }
}

pub fn grade_exercise(input: &Value) -> Value {
    let exercise = &input["exercise"];
    let answer = &input["value"];
    let correct = match exercise.get("t").and_then(Value::as_str) {
        Some("mc") => strict_equal(answer, &exercise["a"]),
        Some("type") => {
            let Some(answer) = answer.as_str() else {
                return Value::Bool(false);
            };
            let normalized = normalize_answer(answer);
            match &exercise["a"] {
                Value::Array(answers) => answers.iter().any(|candidate| {
                    candidate
                        .as_str()
                        .is_some_and(|candidate| candidate == normalized)
                }),
                Value::String(expected) => expected.contains(&normalized),
                _ => false,
            }
        }
        Some("order") => answer.as_array().is_some_and(|answer| {
            answer
                .iter()
                .enumerate()
                .all(|(index, value)| strict_equal(value, &json!(index)))
        }),
        Some("slide") => {
            let target = exercise
                .get("target")
                .filter(|target| !target.is_null())
                .map(|target| number(Some(target)))
                .unwrap_or(2.0);
            (number(Some(answer)) - target).abs() < 0.01
        }
        _ => false,
    };
    Value::Bool(correct)
}

struct SubjectRows {
    id: Value,
    name: Value,
    unit_number: Value,
    lessons: Vec<Value>,
    sections: Vec<Value>,
}

fn rounded_percent(numerator: f64, denominator: f64) -> Value {
    if denominator > 0.0 {
        json!((numerator / denominator * 100.0).round())
    } else {
        Value::Null
    }
}

fn active_rows(rows: &[Value]) -> Vec<Value> {
    rows.iter()
        .filter(|row| field_number(row, "attempts") > 0.0)
        .cloned()
        .collect()
}

fn sort_report_rows(rows: &mut [Value]) {
    rows.sort_by(|a, b| {
        field_number(b, "priority")
            .partial_cmp(&field_number(a, "priority"))
            .unwrap_or(std::cmp::Ordering::Equal)
            .then_with(|| {
                field_number(a, "lastAt")
                    .partial_cmp(&field_number(b, "lastAt"))
                    .unwrap_or(std::cmp::Ordering::Equal)
            })
    });
}

pub fn course_reports(input: &Value) -> Value {
    let course = &input["course"];
    let rows = input
        .get("lessons")
        .and_then(Value::as_array)
        .cloned()
        .unwrap_or_default();
    let active = active_rows(&rows);
    let attempts = active
        .iter()
        .map(|row| field_number(row, "attempts"))
        .sum::<f64>();
    let correct = active
        .iter()
        .map(|row| field_number(row, "correct"))
        .sum::<f64>();
    let wrong = active
        .iter()
        .map(|row| field_number(row, "wrong"))
        .sum::<f64>();
    let first_attempts = active
        .iter()
        .map(|row| field_number(row, "firstTryAttempts"))
        .sum::<f64>();
    let first_correct = active
        .iter()
        .map(|row| field_number(row, "firstTryCorrect"))
        .sum::<f64>();
    let response_total = active
        .iter()
        .map(|row| field_number(row, "averageResponseMs") * field_number(row, "attempts"))
        .sum::<f64>();
    let duration_total = active
        .iter()
        .map(|row| field_number(row, "totalLessonDurationMs"))
        .sum::<f64>();
    let duration_samples = active
        .iter()
        .map(|row| field_number(row, "lessonDurationSamples"))
        .sum::<f64>();
    let last_activity = active
        .iter()
        .map(|row| field_number(row, "lastAt"))
        .reduce(js_max)
        .unwrap_or(0.0);
    let mut sorted_lessons = active.clone();
    sort_report_rows(&mut sorted_lessons);
    let lesson_report = json!({
        "program":course.get("name").filter(|value| truthy(value)).unwrap_or(&json!("Programa actual")),
        "programId":course.get("id").filter(|value| truthy(value)).unwrap_or(&json!("")),
        "totalLessons":rows.len(),
        "activeLessons":active.len(),
        "attempts":attempts,
        "correct":correct,
        "wrong":wrong,
        "accuracy":rounded_percent(correct,attempts),
        "firstTryAttempts":first_attempts,
        "firstTryCorrect":first_correct,
        "firstTryAccuracy":rounded_percent(first_correct,first_attempts),
        "averageResponseMs":if attempts > 0.0 {(response_total/attempts).round()} else {0.0},
        "averageLessonDurationMs":if duration_samples > 0.0 {(duration_total/duration_samples).round()} else {0.0},
        "hints":active.iter().map(|row| field_number(row,"hints")).sum::<f64>(),
        "completedSessions":active.iter().map(|row| field_number(row,"completedSessions")).sum::<f64>(),
        "lastActivityAt":if last_activity == 0.0 {Value::Null} else {json!(last_activity)},
        "lessons":sorted_lessons,
        "updatedAt":input.get("updatedAt").cloned().unwrap_or(Value::Null)
    });

    let mut subject_groups = Vec::<SubjectRows>::new();
    let mut subject_indices = HashMap::<String, usize>::new();
    for unit in course
        .get("units")
        .and_then(Value::as_array)
        .into_iter()
        .flatten()
    {
        let subject_id = unit
            .get("subjectId")
            .filter(|value| truthy(value))
            .or_else(|| unit.get("id"))
            .cloned()
            .unwrap_or(Value::Null);
        let subject_name = unit
            .get("subjectName")
            .filter(|value| truthy(value))
            .unwrap_or(&subject_id)
            .clone();
        let key = id_key(&subject_id);
        let index = *subject_indices.entry(key).or_insert_with(|| {
            subject_groups.push(SubjectRows {
                id: subject_id.clone(),
                name: subject_name.clone(),
                unit_number: unit.get("n").cloned().unwrap_or(Value::Null),
                lessons: Vec::new(),
                sections: Vec::new(),
            });
            subject_groups.len() - 1
        });
        let group = &mut subject_groups[index];
        let section = unit.get("title").cloned().unwrap_or(Value::Null);
        if !group.sections.contains(&section) {
            group.sections.push(section);
        }
        for node in unit
            .get("nodes")
            .and_then(Value::as_array)
            .into_iter()
            .flatten()
        {
            if matches!(
                node.get("kind").and_then(Value::as_str),
                Some("boss" | "intro")
            ) {
                continue;
            }
            let ids = node
                .get("lessons")
                .and_then(Value::as_array)
                .cloned()
                .unwrap_or_else(|| vec![node.get("lessonId").cloned().unwrap_or(Value::Null)]);
            for lesson_id in ids.into_iter().filter(truthy) {
                if !group.lessons.contains(&lesson_id) {
                    group.lessons.push(lesson_id);
                }
            }
        }
    }

    let subjects = subject_groups
        .into_iter()
        .map(|group| {
            let lesson_rows = group
                .lessons
                .iter()
                .filter_map(|lesson_id| {
                    rows.iter()
                        .find(|row| strict_equal(&row["lessonId"], lesson_id))
                        .cloned()
                })
                .collect::<Vec<_>>();
            let active_lessons = active_rows(&lesson_rows);
            let attempts = active_lessons
                .iter()
                .map(|row| field_number(row, "attempts"))
                .sum::<f64>();
            let correct = active_lessons
                .iter()
                .map(|row| field_number(row, "correct"))
                .sum::<f64>();
            let wrong = active_lessons
                .iter()
                .map(|row| field_number(row, "wrong"))
                .sum::<f64>();
            let first_attempts = active_lessons
                .iter()
                .map(|row| field_number(row, "firstTryAttempts"))
                .sum::<f64>();
            let first_correct = active_lessons
                .iter()
                .map(|row| field_number(row, "firstTryCorrect"))
                .sum::<f64>();
            let response_total = active_lessons
                .iter()
                .map(|row| {
                    field_number(row, "averageResponseMs") * field_number(row, "attempts")
                })
                .sum::<f64>();
            let hints = active_lessons
                .iter()
                .map(|row| field_number(row, "hints"))
                .sum::<f64>();
            let duration_total = active_lessons
                .iter()
                .map(|row| field_number(row, "totalLessonDurationMs"))
                .sum::<f64>();
            let duration_samples = active_lessons
                .iter()
                .map(|row| field_number(row, "lessonDurationSamples"))
                .sum::<f64>();
            let last_at = active_lessons
                .iter()
                .map(|row| field_number(row, "lastAt"))
                .reduce(js_max)
                .unwrap_or(0.0);
            let retry_count = js_max(0.0, attempts - first_attempts);
            let retry_rate = if attempts > 0.0 {
                (retry_count / attempts * 100.0).round()
            } else {
                0.0
            };
            let first_accuracy = if first_attempts > 0.0 {
                Some((first_correct / first_attempts * 100.0).round())
            } else {
                None
            };
            let age_days = (last_at != 0.0).then(|| js_max(0.0, (field_number(input, "now") - last_at) / 86_400_000.0));
            let interval = first_accuracy.map_or(3.0, |accuracy| {
                if accuracy < 55.0 { 1.0 }
                else if accuracy < 70.0 { 2.0 }
                else if accuracy < 85.0 { 4.0 }
                else if accuracy < 93.0 { 7.0 }
                else { 14.0 }
            });
            let overdue = last_at != 0.0 && last_at + interval * 86_400_000.0 <= field_number(input, "now");
            let error_rate = first_accuracy.map_or(0.5, |accuracy| 1.0 - accuracy / 100.0);
            let age_boost = age_days.map_or(0.0, |age| clamp(age / js_max(interval, 1.0), 0.0, 1.0) * 0.18);
            let hint_rate = if attempts > 0.0 { js_min(1.0, hints / attempts) } else { 0.0 };
            let priority = clamp(
                error_rate * 0.58 + (retry_rate / 100.0) * 0.18 + hint_rate * 0.08
                    + age_boost + if first_attempts < 3.0 {0.04} else {0.0},
                0.0, 1.0
            );
            let reason = if first_accuracy.is_some_and(|accuracy| accuracy < 65.0) {
                "La materia necesita más práctica al primer intento"
            } else if retry_rate >= 25.0 {
                "En varios ejercicios hubo que reintentar"
            } else if overdue {
                "Ya toca volver a practicar esta materia"
            } else if hints > 0.0 {
                "Conviene reforzar la práctica independiente"
            } else {
                "Repaso de mantenimiento"
            };
            json!({
                "subjectId":group.id,
                "subjectName":group.name,
                "unitNumber":group.unit_number,
                "sectionCount":group.sections.len(),
                "lessonCount":group.lessons.len(),
                "activeLessons":active_lessons.len(),
                "lessonIds":group.lessons,
                "attempts":attempts,
                "correct":correct,
                "wrong":wrong,
                "firstTryAttempts":first_attempts,
                "firstTryCorrect":first_correct,
                "firstTryAccuracy":first_accuracy,
                "accuracy":rounded_percent(correct,attempts),
                "retryCount":retry_count,
                "retryRate":retry_rate,
                "hints":hints,
                "averageResponseMs":if attempts > 0.0 {(response_total/attempts).round()} else {0.0},
                "averageLessonDurationMs":if duration_samples > 0.0 {(duration_total/duration_samples).round()} else {0.0},
                "lessonDurationSamples":duration_samples,
                "lastAt":if last_at == 0.0 {Value::Null} else {json!(last_at)},
                "overdue":overdue,
                "priority":priority,
                "reason":reason
            })
        })
        .collect::<Vec<_>>();
    let active_subjects = subjects
        .iter()
        .filter(|subject| field_number(subject, "attempts") > 0.0)
        .cloned()
        .collect::<Vec<_>>();
    let total_subject_attempts = active_subjects
        .iter()
        .map(|subject| field_number(subject, "attempts"))
        .sum::<f64>();
    let subject_first_attempts = active_subjects
        .iter()
        .map(|subject| field_number(subject, "firstTryAttempts"))
        .sum::<f64>();
    let subject_first_correct = active_subjects
        .iter()
        .map(|subject| field_number(subject, "firstTryCorrect"))
        .sum::<f64>();
    let subject_response_total = active_subjects
        .iter()
        .map(|subject| {
            field_number(subject, "averageResponseMs") * field_number(subject, "attempts")
        })
        .sum::<f64>();
    let subject_duration_total = active_subjects
        .iter()
        .map(|subject| {
            field_number(subject, "averageLessonDurationMs")
                * field_number(subject, "lessonDurationSamples")
        })
        .sum::<f64>();
    let subject_duration_samples = active_subjects
        .iter()
        .map(|subject| field_number(subject, "lessonDurationSamples"))
        .sum::<f64>();
    let mut sorted_subjects = active_subjects;
    sort_report_rows(&mut sorted_subjects);
    let subject_report = json!({
        "program":course.get("name").filter(|value| truthy(value)).unwrap_or(&json!("Programa actual")),
        "programId":course.get("id").filter(|value| truthy(value)).unwrap_or(&json!("")),
        "totalSubjects":subjects.len(),
        "activeSubjects":sorted_subjects.len(),
        "attempts":total_subject_attempts,
        "firstTryAccuracy":rounded_percent(subject_first_correct,subject_first_attempts),
        "averageResponseMs":if total_subject_attempts > 0.0 {(subject_response_total/total_subject_attempts).round()} else {0.0},
        "averageLessonDurationMs":if subject_duration_samples > 0.0 {(subject_duration_total/subject_duration_samples).round()} else {0.0},
        "subjects":sorted_subjects,
        "updatedAt":input.get("updatedAt").cloned().unwrap_or(Value::Null)
    });
    json!({"lessonReport":lesson_report,"subjectReport":subject_report})
}

fn requested_limit(input: &Value, default: f64) -> usize {
    let value = input
        .get("limit")
        .map(|value| number(Some(value)))
        .unwrap_or(default);
    if value.is_finite() {
        value.max(0.0).floor() as usize
    } else {
        0
    }
}

pub fn build_practice_plan(input: &Value) -> Value {
    let playable = input
        .get("playableLessonIds")
        .and_then(Value::as_array)
        .into_iter()
        .flatten()
        .map(id_key)
        .collect::<std::collections::HashSet<_>>();
    let mut subjects = input
        .get("subjects")
        .and_then(Value::as_array)
        .cloned()
        .unwrap_or_default()
        .into_iter()
        .filter(|subject| {
            subject["lessonIds"]
                .as_array()
                .is_some_and(|ids| ids.iter().any(|id| playable.contains(&id_key(id))))
        })
        .collect::<Vec<_>>();
    sort_report_rows(&mut subjects);
    subjects.truncate(requested_limit(input, 5.0));
    Value::Array(subjects)
}

#[derive(Default)]
struct WeaknessGroup {
    node_id: Value,
    title: String,
    lesson_ids: Vec<Value>,
    attempts: f64,
    first_attempts: f64,
    first_correct: f64,
    retries: f64,
    hints: f64,
    overdue: bool,
    priority: f64,
    last_at: f64,
}

pub fn build_weakness_plan(input: &Value) -> Value {
    let playable = input
        .get("playableLessonIds")
        .and_then(Value::as_array)
        .into_iter()
        .flatten()
        .map(id_key)
        .collect::<std::collections::HashSet<_>>();
    let mut groups = Vec::<WeaknessGroup>::new();
    let mut group_indices = HashMap::<String, usize>::new();
    for row in input
        .get("lessons")
        .and_then(Value::as_array)
        .into_iter()
        .flatten()
    {
        let Some(lesson_id) = row.get("lessonId") else {
            continue;
        };
        if !playable.contains(&id_key(lesson_id)) {
            continue;
        }
        let node_id = row
            .get("nodeId")
            .filter(|value| truthy(value))
            .unwrap_or(lesson_id)
            .clone();
        let key = id_key(&node_id);
        let index = *group_indices.entry(key).or_insert_with(|| {
            let title = row
                .get("title")
                .filter(|value| truthy(value))
                .unwrap_or(lesson_id);
            groups.push(WeaknessGroup {
                node_id: node_id.clone(),
                title: js_property_key(title)
                    .split(" · Lección")
                    .next()
                    .unwrap_or_default()
                    .to_owned(),
                ..WeaknessGroup::default()
            });
            groups.len() - 1
        });
        let group = &mut groups[index];
        group.lesson_ids.push(lesson_id.clone());
        group.attempts += field_number(row, "attempts");
        group.first_attempts += field_number(row, "firstTryAttempts");
        group.first_correct += field_number(row, "firstTryCorrect");
        group.retries += field_number(row, "retryCount");
        group.hints += field_number(row, "hints");
        group.overdue |= row["overdue"].as_bool().unwrap_or(false);
        group.priority = js_max(group.priority, field_number(row, "priority"));
        group.last_at = js_max(group.last_at, field_number(row, "lastAt"));
    }
    let mut groups = groups
        .into_iter()
        .filter_map(|group| {
            let accuracy = if group.first_attempts > 0.0 {
                Some((group.first_correct / group.first_attempts * 100.0).round())
            } else {
                None
            };
            let retry_rate = if group.attempts > 0.0 {
                (group.retries / group.attempts * 100.0).round()
            } else {
                0.0
            };
            let hint_rate = if group.attempts > 0.0 {
                group.hints / group.attempts
            } else {
                0.0
            };
            let weakness = if accuracy.is_some_and(|accuracy| accuracy < 75.0) {
                "errors"
            } else if retry_rate >= 25.0 {
                "retries"
            } else if hint_rate >= 0.3 {
                "hints"
            } else if group.overdue && accuracy.is_some_and(|accuracy| accuracy < 90.0) {
                "overdue"
            } else {
                return None;
            };
            Some(json!({
                "nodeId":group.node_id,
                "title":group.title,
                "lessonIds":group.lesson_ids,
                "attempts":group.attempts,
                "firstTryAttempts":group.first_attempts,
                "firstTryCorrect":group.first_correct,
                "retryCount":group.retries,
                "hints":group.hints,
                "overdue":group.overdue,
                "priority":group.priority,
                "lastAt":group.last_at,
                "firstTryAccuracy":accuracy,
                "retryRate":retry_rate,
                "weakness":weakness
            }))
        })
        .collect::<Vec<_>>();
    sort_report_rows(&mut groups);
    groups.truncate(requested_limit(input, 5.0));
    Value::Array(groups)
}

pub fn rank_exercises(input: &Value) -> Value {
    let course_id = &input["courseId"];
    let bank = &input["bank"];
    let events = input
        .get("events")
        .and_then(Value::as_array)
        .into_iter()
        .flatten()
        .filter(|event| {
            event.get("kind").and_then(Value::as_str) == Some("answer")
                && event.get("courseId") == Some(course_id)
        })
        .collect::<Vec<_>>();
    let now = field_number(input, "now");
    let mut candidates = Vec::<Value>::new();
    for lesson_id in input
        .get("lessonIds")
        .and_then(Value::as_array)
        .into_iter()
        .flatten()
    {
        let Some(exercises) = bank
            .get(js_property_key(lesson_id))
            .and_then(Value::as_array)
        else {
            continue;
        };
        let mut stats = HashMap::<String, ExerciseStats>::new();
        for event in events
            .iter()
            .filter(|event| event.get("lessonId") == Some(lesson_id))
        {
            let exercise_id = event
                .get("exerciseId")
                .filter(|value| truthy(value))
                .cloned()
                .unwrap_or_else(|| json!(format!("{}:unknown", js_property_key(lesson_id))));
            let entry = stats.entry(id_key(&exercise_id)).or_default();
            entry.attempts += 1.0;
            if !event.get("correct").is_some_and(truthy) {
                entry.wrong += 1.0;
                entry.first_wrong += f64::from(u8::from(event.get("attemptNo") == Some(&json!(1))));
            }
            let at = event
                .get("at")
                .filter(|value| truthy(value))
                .map(|value| number(Some(value)))
                .unwrap_or(0.0);
            entry.last_at = js_max(entry.last_at, at);
        }
        for (index, exercise) in exercises.iter().enumerate() {
            let generated_id = json!(format!("{}:{index}", js_property_key(lesson_id)));
            let exercise_id = exercise
                .get("exerciseId")
                .filter(|value| truthy(value))
                .cloned()
                .unwrap_or(generated_id);
            let stats = stats.get(&id_key(&exercise_id));
            let (attempts, first_wrong, wrong, last_at) =
                stats.map_or((0.0, 0.0, 0.0, 0.0), |stats| {
                    (
                        stats.attempts,
                        stats.first_wrong,
                        stats.wrong,
                        stats.last_at,
                    )
                });
            let days = if last_at != 0.0 {
                js_max(0.0, (now - last_at) / 86_400_000.0)
            } else {
                30.0
            };
            let priority = first_wrong * 2.0
                + wrong * 0.7
                + js_max(0.0, attempts - 1.0) * 0.25
                + clamp(days / 30.0, 0.0, 1.0) * 0.4;
            let mut candidate = exercise.as_object().cloned().unwrap_or_default();
            candidate.insert("_lessonId".to_owned(), lesson_id.clone());
            candidate.insert("_exerciseIndex".to_owned(), json!(index));
            candidate.insert("_exerciseId".to_owned(), exercise_id);
            candidate.insert("_reviewPriority".to_owned(), json!(priority));
            candidate.insert("_lastSeen".to_owned(), json!(last_at));
            candidates.push(Value::Object(candidate));
        }
    }
    candidates.sort_by(|a, b| {
        field_number(b, "_reviewPriority")
            .partial_cmp(&field_number(a, "_reviewPriority"))
            .unwrap_or(std::cmp::Ordering::Equal)
            .then_with(|| {
                field_number(a, "_lastSeen")
                    .partial_cmp(&field_number(b, "_lastSeen"))
                    .unwrap_or(std::cmp::Ordering::Equal)
            })
    });
    let limit = requested_limit(input, 10.0).max(1);
    candidates.truncate(limit);
    for candidate in &mut candidates {
        if let Some(object) = candidate.as_object_mut() {
            object.remove("_reviewPriority");
            object.remove("_lastSeen");
        }
    }
    Value::Array(candidates)
}

unsafe fn input_json(pointer: u32, length: u32) -> Value {
    let input = std::slice::from_raw_parts(pointer as *const u8, length as usize);
    let input = std::str::from_utf8(input).expect("client passed invalid UTF-8");
    serde_json::from_str(input).expect("client passed invalid JSON")
}

fn output_json(value: &Value) -> u64 {
    let output = serde_json::to_vec(value).expect("client result must serialize");
    let output = output.into_boxed_slice();
    let output_length = output.len() as u32;
    let output_pointer = Box::into_raw(output) as *mut u8 as usize as u32;
    (u64::from(output_length) << 32) | u64::from(output_pointer)
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn lesson_models_json(pointer: u32, length: u32) -> u64 {
    output_json(&lesson_models(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn build_topics_json(pointer: u32, length: u32) -> u64 {
    output_json(&build_topics(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn summarize_json(pointer: u32, length: u32) -> u64 {
    output_json(&summarize(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn compose_session_json(pointer: u32, length: u32) -> u64 {
    output_json(&compose_session(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn apply_learning_event_json(pointer: u32, length: u32) -> u64 {
    output_json(&apply_learning_event(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn rebuild_learning_rollups_json(pointer: u32, length: u32) -> u64 {
    output_json(&rebuild_learning_rollups(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn lesson_statistics_json(pointer: u32, length: u32) -> u64 {
    output_json(&lesson_statistics(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn grade_exercise_json(pointer: u32, length: u32) -> u64 {
    output_json(&grade_exercise(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn course_reports_json(pointer: u32, length: u32) -> u64 {
    output_json(&course_reports(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn build_practice_plan_json(pointer: u32, length: u32) -> u64 {
    output_json(&build_practice_plan(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn build_weakness_plan_json(pointer: u32, length: u32) -> u64 {
    output_json(&build_weakness_plan(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn rank_exercises_json(pointer: u32, length: u32) -> u64 {
    output_json(&rank_exercises(&input_json(pointer, length)))
}

#[no_mangle]
pub extern "C" fn alloc(length: u32) -> u32 {
    let buffer = vec![0u8; length as usize].into_boxed_slice();
    Box::into_raw(buffer) as *mut u8 as usize as u32
}

#[no_mangle]
/// # Safety
/// `pointer` must be a live buffer returned by `alloc` with this exact `length`.
pub unsafe extern "C" fn dealloc(pointer: u32, length: u32) {
    let slice = std::ptr::slice_from_raw_parts_mut(pointer as *mut u8, length as usize);
    drop(Box::from_raw(slice));
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8.
pub unsafe extern "C" fn normalize(pointer: u32, length: u32) -> u64 {
    let input = std::slice::from_raw_parts(pointer as *const u8, length as usize);
    let value = std::str::from_utf8(input).expect("client passed invalid UTF-8");
    let output = normalize_answer(value).into_bytes().into_boxed_slice();
    let output_length = output.len() as u32;
    let output_pointer = Box::into_raw(output) as *mut u8 as usize as u32;
    (u64::from(output_length) << 32) | u64::from(output_pointer)
}

#[cfg(test)]
mod tests {
    use super::{
        apply_learning_event, bkt_update, days_until_recall, lesson_models, lesson_statistics,
        next_half_life, normalize_answer, recall_at,
    };
    use serde_json::json;

    #[test]
    fn matches_the_javascript_answer_normalizer() {
        assert_eq!(normalize_answer(" 3 · X² + 1.0 "), "3x^2+10");
        assert_eq!(normalize_answer("A\tB\nX³+Y⁴"), "abx^3+y^4");
        assert_eq!(normalize_answer("\u{0085}A\u{0085}"), "\u{0085}a\u{0085}");
    }

    #[test]
    fn ports_bkt_and_spaced_recall_formulas() {
        assert!(bkt_update(0.3, 1, 0.25, 0.12, 0.1) > 0.3);
        assert!(bkt_update(0.5, 0, 0.25, 0.12, 0.1) < 0.5);
        assert!(bkt_update(0.3, 1, 0.05, 0.12, 0.1) > bkt_update(0.3, 1, 0.25, 0.12, 0.1));
        assert!(next_half_life(2.0, 5.0, 5.0, 2.0) > next_half_life(2.0, 5.0, 5.0, 0.0));
        assert!(next_half_life(4.0, 5.0, 1.0, 3.0) < 4.0);
        assert_eq!(next_half_life(3.0, 1.0, 1.0, 1.0), 3.0);
        assert!((recall_at(5.0, 5.0) - 0.5).abs() < 1e-12);
        assert!((days_until_recall(5.0, 0.5) - 5.0).abs() < 1e-12);
    }

    #[test]
    fn calculates_first_try_mastery_and_ignores_other_courses() {
        let events = (0..8)
            .map(|index| {
                json!({
                    "courseId":"math",
                    "lessonId":"lesson-1",
                    "kind":"answer",
                    "attemptNo":1,
                    "correct":index < 6,
                    "responseMs":1000,
                    "at":index * 1000,
                    "sessionId":"session-1",
                    "type":"type"
                })
            })
            .chain(std::iter::once(json!({
                "courseId":"other",
                "lessonId":"ignored",
                "kind":"answer",
                "attemptNo":1,
                "correct":true,
                "responseMs":1000,
                "at":9000
            })))
            .collect::<Vec<_>>();
        let output = lesson_models(&json!({
            "courseId":"math",
            "events":events,
            "now":7000
        }));
        assert_eq!(output.as_array().unwrap().len(), 1);
        let model = &output[0];
        assert_eq!(model["lessonId"], "lesson-1");
        assert_eq!(model["evidence"], 8);
        assert_eq!(model["firstTryRate"], 0.75);
        assert!(model["know"].as_f64().unwrap() > 0.0);
    }

    #[test]
    fn records_events_and_derives_lesson_statistics() {
        let event = json!({
            "kind":"answer","courseId":"math","lessonId":"lesson-1","exerciseId":"exercise-1",
            "attemptNo":1,"correct":true,"responseMs":1200,"at":10,"mode":"practice"
        });
        let updated = apply_learning_event(&json!({
            "event":event,"now":20,"updateProgram":true
        }));
        assert_eq!(updated["lesson"]["attempts"], 1);
        assert_eq!(updated["lesson"]["firstTryCorrect"], 1);
        assert_eq!(updated["lesson"]["uniqueExercises"], json!(["exercise-1"]));
        assert_eq!(updated["program"]["correct"], 1);

        let stats = lesson_statistics(&json!({
            "stats":updated["lesson"],"courseId":"math","lessonId":"lesson-1","now":20
        }));
        assert_eq!(stats["firstTryAccuracy"], 100.0);
        assert_eq!(stats["averageResponseMs"], 1200.0);
        assert_eq!(stats["lastAt"].as_f64(), Some(10.0));
    }
}
