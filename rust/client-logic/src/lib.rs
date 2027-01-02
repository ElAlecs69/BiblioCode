use serde_json::{json, Map, Value};
use std::collections::{HashMap, HashSet};
use unicode_normalization::UnicodeNormalization;

fn duel_expression(input: &Value) -> Value {
    use bibliocode_duel_expr as expr;

    let operation = input.get("operation").and_then(Value::as_str).unwrap_or("");
    let source = input.get("source").and_then(Value::as_str).unwrap_or("");
    let parse = |source: &str| expr::parse(source);
    let as_error =
        |error: expr::ExprError| json!({"ok":false,"code":error.code,"message":error.message});
    match operation {
        "catalog" => {
            let programs = expr::problems::program_catalog()
                .iter()
                .map(|program| {
                    json!({
                        "id":program.id,
                        "name":program.name,
                        "badge":program.badge,
                        "tiers":program.tiers.iter().map(|tier| json!({
                            "tier":tier.tier,
                            "label":tier.label,
                            "seconds":tier.seconds,
                            "problemCount":tier.problem_count
                        })).collect::<Vec<_>>()
                    })
                })
                .collect::<Vec<_>>();
            json!({"ok":true,"programs":programs})
        }
        "is_course" => {
            let course = input.get("courseId").and_then(Value::as_str).unwrap_or("");
            json!({"ok":true,"value":expr::problems::is_duel_course(course)})
        }
        "make_problem" => {
            let course = input.get("courseId").and_then(Value::as_str).unwrap_or("");
            let tier = input.get("tier").and_then(Value::as_u64).unwrap_or(0) as u8;
            let seed = input.get("seed").and_then(Value::as_str).unwrap_or("");
            let index = input.get("index").and_then(Value::as_u64).unwrap_or(0) as usize;
            if !expr::problems::is_duel_course(course) {
                return json!({"ok":false,"code":"invalid_course","message":format!("programa sin duelos: {course}")});
            }
            let Some(time_limit_sec) = expr::problems::time_limit_sec(course, tier) else {
                return json!({"ok":false,"code":"invalid_tier","message":format!("nivel no válido: {tier}")});
            };
            let Some(problem) = expr::problems::make_problem(course, tier, seed, index) else {
                return json!({"ok":false,"code":"invalid_problem","message":"No existe ese problema de duelo."});
            };
            json!({"ok":true,"value":{
                "id":format!("{course}:{tier}:{index}"),
                "index":index,
                "prompt":problem.prompt,
                "hint":problem.hint(),
                "kind":problem.kind(),
                "timeLimitSec":time_limit_sec,
                "solution":problem.solution
            }})
        }
        "validate" => match parse(source) {
            Ok(_) => json!({"ok":true}),
            Err(error) => as_error(error),
        },
        "evaluate" => match parse(source) {
            Ok(ast) => {
                json!({"ok":true,"value":expr::evaluate(&ast, input.get("x").and_then(Value::as_f64).unwrap_or(f64::NAN))})
            }
            Err(error) => as_error(error),
        },
        "eval_number" => match expr::eval_number(source) {
            Ok(value) => json!({"ok":true,"value":value}),
            Err(error) => as_error(error),
        },
        "pretty" => match parse(source) {
            Ok(ast) => json!({"ok":true,"value":expr::pretty(&ast)}),
            Err(error) => as_error(error),
        },
        "uses_x" => match parse(source) {
            Ok(ast) => json!({"ok":true,"value":expr::uses_x(&ast)}),
            Err(error) => as_error(error),
        },
        "derivative_at" => match parse(source) {
            Ok(ast) => {
                json!({"ok":true,"value":expr::derivative_at(&ast, input.get("x").and_then(Value::as_f64).unwrap_or(f64::NAN))})
            }
            Err(error) => as_error(error),
        },
        "same_function" | "is_antiderivative" => {
            let other = input.get("other").and_then(Value::as_str).unwrap_or("");
            match (parse(source), parse(other)) {
                (Ok(left), Ok(right)) => json!({
                    "ok":true,
                    "value":if operation == "same_function" {
                        expr::same_function(&left, &right)
                    } else {
                        expr::is_antiderivative(&left, &right)
                    }
                }),
                (Err(error), _) | (_, Err(error)) => as_error(error),
            }
        }
        "check_problem" => {
            let course = input.get("courseId").and_then(Value::as_str).unwrap_or("");
            let tier = input.get("tier").and_then(Value::as_u64).unwrap_or(0) as u8;
            let seed = input.get("seed").and_then(Value::as_str).unwrap_or("");
            let index = input.get("index").and_then(Value::as_u64).unwrap_or(0) as usize;
            let answer = input.get("answer").and_then(Value::as_str).unwrap_or("");
            match expr::problems::make_problem(course, tier, seed, index) {
                Some(problem) => match problem.check(answer) {
                    Ok(value) => json!({"ok":true,"value":value}),
                    Err(invalid) => json!({"ok":false,"invalid":invalid}),
                },
                None => {
                    json!({"ok":false,"code":"invalid_problem","message":"No existe ese problema de duelo."})
                }
            }
        }
        "preview" => {
            if source.trim().is_empty() {
                return json!({"ok":false,"error":""});
            }
            match parse(source) {
                Ok(ast) => json!({"ok":true,"text":expr::pretty(&ast)}),
                Err(error) => json!({"ok":false,"error":error.message}),
            }
        }
        _ => {
            json!({"ok":false,"code":"unknown_operation","message":"Operación de expresión no válida."})
        }
    }
}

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

fn js_string(value: &Value) -> String {
    match value {
        Value::Null => "null".to_owned(),
        Value::Bool(value) => value.to_string(),
        Value::Number(value) => value.to_string(),
        Value::String(value) => value.clone(),
        Value::Array(values) => values
            .iter()
            .map(|value| match value {
                Value::Null => String::new(),
                _ => js_string(value),
            })
            .collect::<Vec<_>>()
            .join(","),
        Value::Object(_) => "[object Object]".to_owned(),
    }
}

fn trim_js_whitespace(value: &str) -> &str {
    value.trim_matches(js_whitespace)
}

pub fn score_config() -> Value {
    json!({"lessonScore":10,"firstLevel":50,"step":10})
}

pub fn render_app_shell() -> Value {
    json!(
        r#"
<div id="app">
<nav><div class="logo" id="logo">bibliocode</div>
<button class="ni on" data-view="learn">🏠 APRENDER</button><button class="ni" data-view="practice">🏋️ PRACTICAR</button><button class="ni" data-view="leagues">🛡️ LIGAS</button><button class="ni" data-view="clans">🏰 CLANES</button><button class="ni" data-view="challenges">🎁 DESAFÍOS<i class="dot hide" id="dot-ch"></i></button><button class="ni" data-view="achievements">🏆 LOGROS<i class="dot hide" id="dot-ac"></i></button><button class="ni" data-view="profile"><span id="pf-ic" style="line-height:0">👤</span> PERFIL</button><button class="ni" data-view="shop">🛒 TIENDA</button><button class="ni" data-view="settings">⚙️ AJUSTES</button><button class="ni" id="mute">🔊 SONIDO</button></nav>
<main id="main"><div id="view-learn"><header class="banner" id="banner"></header><div class="path" id="path"></div></div><div id="view-practice" class="hide"></div><div id="view-leagues" class="hide"></div><div id="view-challenges" class="hide"></div><div id="view-achievements" class="hide"></div><div id="view-profile" class="hide"></div><div id="view-clans" class="hide"></div><div id="view-player" class="hide"></div><div id="view-shop" class="hide"></div><div id="view-settings" class="hide"></div><div id="view-guide" class="hide"></div></main>
<aside><div class="stats" id="stats"></div><div class="panel" id="quests"></div><div class="panel" id="medals-side"></div><div class="panel" id="league"></div></aside>
</div>
<div id="toasts" aria-live="polite" aria-atomic="false"></div>
<div id="lesson" class="hide"><button class="aibtn" id="ai">🤖 Tutor IA</button><div id="run" aria-live="off"></div>
<div id="qd" class="hide" role="dialog" aria-modal="true" aria-labelledby="qt"><div class="qc"><div id="qmas" class="qmas" aria-hidden="true"></div><h2 id="qt">¡Espera, no te vayas! Perderás tu progreso si te rindes ahora</h2><button class="big blue" id="qstay">Sigue aprendiendo</button><button class="qend" id="qend">TERMINAR SESIÓN</button></div></div>
<div id="tutor" aria-live="polite"><div class="th"><span>🤖 Tutor IA</span><button class="x" id="tc" aria-label="Cerrar">✕</button></div><div id="msgs"></div><div class="sug"><button>Dame una pista</button><button>Explícame el concepto</button><button>¿Por qué?</button></div><div class="tin"><input class="inp" id="ti" placeholder="Escribe tu duda…" autocomplete="off"><button class="big" id="ts">➤</button></div></div></div>
<div id="done" class="hide"><div class="dn" id="dn"></div><div class="dnf"><button class="big" id="again">Continuar</button></div></div>
"#
    )
}

fn escape_html(value: &str) -> String {
    let mut escaped = String::with_capacity(value.len());
    for character in value.chars() {
        escaped.push_str(match character {
            '&' => "&amp;",
            '<' => "&lt;",
            '>' => "&gt;",
            '"' => "&quot;",
            '\'' => "&#39;",
            _ => {
                escaped.push(character);
                continue;
            }
        });
    }
    escaped
}

fn field_text(input: &Value, key: &str) -> String {
    input
        .get(key)
        .map(js_string)
        .unwrap_or_else(|| "undefined".to_owned())
}

pub fn country_catalog() -> Value {
    json!([
        {"code":"MX","name":"México","g":"es","w":22},
        {"code":"US","name":"Estados Unidos","g":"en","w":8},
        {"code":"CO","name":"Colombia","g":"es","w":7},
        {"code":"AR","name":"Argentina","g":"es","w":7},
        {"code":"ES","name":"España","g":"es","w":7},
        {"code":"CL","name":"Chile","g":"es","w":4},
        {"code":"PE","name":"Perú","g":"es","w":5},
        {"code":"BR","name":"Brasil","g":"pt","w":8},
        {"code":"VE","name":"Venezuela","g":"es","w":3},
        {"code":"EC","name":"Ecuador","g":"es","w":3},
        {"code":"GT","name":"Guatemala","g":"es","w":2},
        {"code":"BO","name":"Bolivia","g":"es","w":2},
        {"code":"UY","name":"Uruguay","g":"es","w":1.5},
        {"code":"DO","name":"Rep. Dominicana","g":"es","w":2},
        {"code":"CR","name":"Costa Rica","g":"es","w":1.5},
        {"code":"PA","name":"Panamá","g":"es","w":1.5},
        {"code":"HN","name":"Honduras","g":"es","w":1.5},
        {"code":"SV","name":"El Salvador","g":"es","w":1},
        {"code":"NI","name":"Nicaragua","g":"es","w":1},
        {"code":"PY","name":"Paraguay","g":"es","w":1},
        {"code":"FR","name":"Francia","g":"fr","w":3},
        {"code":"DE","name":"Alemania","g":"de","w":3},
        {"code":"IN","name":"India","g":"hi","w":4},
        {"code":"JP","name":"Japón","g":"ja","w":3},
        {"code":"GB","name":"Reino Unido","g":"en","w":3},
        {"code":"CA","name":"Canadá","g":"en","w":2}
    ])
}

pub fn country_lookup(code: &Value) -> Value {
    country_catalog()
        .as_array()
        .and_then(|countries| {
            countries
                .iter()
                .find(|country| country.get("code") == Some(code))
        })
        .cloned()
        .unwrap_or_else(|| country_catalog()[0].clone())
}

pub fn country_flag(code: &Value) -> Value {
    let flag = code
        .as_str()
        .unwrap_or_default()
        .chars()
        .filter_map(|character| char::from_u32(127397 + character as u32))
        .collect::<String>();
    json!(flag)
}

pub fn league_catalog() -> Value {
    json!([
        {"name":"Papel","min":0,"emblem":"sheet","pal":{"a":"#f4efe0","b":"#d9d2bd","c":"#a89f86","d":"#7d7660","e":"#ffffff"}},
        {"name":"Plástico","min":100,"emblem":"brick","pal":{"a":"#6ec6ff","b":"#2e9be6","c":"#1b6fb0","d":"#124a78","e":"#ffd23f"}},
        {"name":"Madera","min":250,"emblem":"planks","pal":{"a":"#c58b52","b":"#9a6234","c":"#6b4222","d":"#4a2d17","e":"#e2b27a"}},
        {"name":"Cuero","min":500,"emblem":"stitch","pal":{"a":"#b5683a","b":"#8a4a26","c":"#5e3016","d":"#3e1f0e","e":"#e8b07a"}},
        {"name":"Cristal","min":800,"emblem":"gemhex","pal":{"a":"#d9b8ff","b":"#9b5de5","c":"#6a2fb0","d":"#3f1a75","e":"#f2e6ff"}},
        {"name":"Cobre","min":1200,"emblem":"coin","pal":{"a":"#f0a070","b":"#c8683a","c":"#8a3f1f","d":"#5a2512","e":"#ffd0a8"}},
        {"name":"Bronce","min":1700,"emblem":"sword","pal":{"a":"#e0a55a","b":"#b87333","c":"#7a4a1f","d":"#4e2f12","e":"#f7d09a"}},
        {"name":"Hierro","min":2300,"emblem":"swords","pal":{"a":"#c9ced6","b":"#8a929e","c":"#555c66","d":"#30353c","e":"#e8ecf2"}},
        {"name":"Plata","min":3000,"emblem":"swords","pal":{"a":"#f2f5fa","b":"#b9c3d0","c":"#7d8896","d":"#4a5360","e":"#ffffff"}},
        {"name":"Oro","min":3800,"emblem":"star","pal":{"a":"#ffe27a","b":"#f2b630","c":"#a8740f","d":"#6b4708","e":"#fff3b8"}},
        {"name":"Diamante","min":4800,"emblem":"gemdia","pal":{"a":"#d8f6ff","b":"#6fd3f5","c":"#2c8fb8","d":"#175677","e":"#ffffff"}},
        {"name":"Esmeralda","min":6000,"emblem":"gememe","pal":{"a":"#8cf0b0","b":"#2fc470","c":"#168045","d":"#0c4a28","e":"#d8ffe8"}},
        {"name":"Maestros","min":7500,"emblem":"helm","pal":{"a":"#c9c9d4","b":"#7f7f94","c":"#454558","d":"#26263a","e":"#ff7a3a"}},
        {"name":"Campeones","min":9500,"emblem":"skull","pal":{"a":"#ff7a5a","b":"#d63b2f","c":"#8a1f1a","d":"#4a0f0c","e":"#ffd23f"}},
        {"name":"Titanes","min":12000,"emblem":"crown","pal":{"a":"#ffd04a","b":"#e09a1a","c":"#8a5a08","d":"#3a2504","e":"#fff7c8"}},
        {"name":"Leyenda","min":15000,"emblem":"sun","pal":{"a":"#ff9ae8","b":"#c04bd8","c":"#6a1f8a","d":"#2b0b45","e":"#ffd23f"}},
        {"name":"Antimateria","min":20000,"emblem":"atom","pal":{"a":"#6bfffa","b":"#1fb7d6","c":"#0b3b6e","d":"#05071a","e":"#7cff6b"}}
    ])
}



/// Prepara las filas del grupo semanal: filtra bloqueados salvo al jugador
/// actual y conserva el mejor EXP semanal entre el servidor y el estado local.
pub fn league_group_model(input: &Value) -> Value {
    let group = input.get("group").filter(|value| value.is_object()).cloned();
    let weekly_xp = field_number(input, "weeklyXp");
    let blocked = input.get("blockedIds").and_then(Value::as_array).cloned().unwrap_or_default();
    let (rows, promote, demote) = if let Some(group) = group {
        let rows = group.get("members").and_then(Value::as_array).into_iter().flatten()
            .filter(|member| member.get("me").is_some_and(truthy)
                || !blocked.iter().any(|id| member.get("id").is_some_and(|member_id| member_id == id)))
            .map(|member| {
                let me = member.get("me").is_some_and(truthy);
                json!({
                    "id":member.get("id").cloned().unwrap_or(Value::Null),
                    "n":member.get("name").cloned().unwrap_or(Value::Null),
                    "xp":if me { js_max(field_number(member, "xp"), weekly_xp) } else { field_number(member, "xp") },
                    "me":me
                })
            }).collect::<Vec<_>>();
        (rows,
         group.get("promote").map(|value| number(Some(value))).unwrap_or(5.0),
         group.get("demote").map(|value| number(Some(value))).unwrap_or(3.0))
    } else {
        (vec![json!({"id":"me","n":"Tú","xp":weekly_xp,"me":true})],5.0,3.0)
    };
    json!({"rows":rows,"promote":promote,"demote":demote})
}

#[cfg(test)]
mod league_group_model_tests {
    use super::league_group_model;
    use serde_json::json;

    #[test]
    fn filters_blocked_members_and_keeps_the_player_and_server_order() {
        let model=league_group_model(&json!({
            "group":{"promote":4,"demote":2,"members":[
                {"id":"a","name":"Ana","xp":30,"me":false},
                {"id":"blocked","name":"Blocked","xp":40,"me":false},
                {"id":"me","name":"Yo","xp":10,"me":true},
                {"id":"b","name":"Beto","xp":20,"me":false}
            ]},
            "blockedIds":["blocked"],"weeklyXp":15
        }));
        assert_eq!(model["rows"].as_array().unwrap().len(),3);
        assert_eq!(model["rows"][0]["id"],"a");
        assert_eq!(model["rows"][1]["id"],"me");
        assert_eq!(model["rows"][1]["xp"],15.0);
        assert_eq!(model["rows"][2]["id"],"b");
        assert_eq!(model["promote"],4.0);
        assert_eq!(model["demote"],2.0);
    }

    #[test]
    fn falls_back_to_self_and_uses_maximum_weekly_xp() {
        let model=league_group_model(&json!({
            "group":{"members":[{"id":"me","name":"Yo","xp":40,"me":true}]},
            "blockedIds":[],"weeklyXp":15
        }));
        assert_eq!(model["rows"][0]["xp"],40.0);
        let empty=league_group_model(&json!({"group":null,"weeklyXp":70}));
        assert_eq!(empty["rows"],json!([{"id":"me","n":"Tú","xp":70.0,"me":true}]));
        assert_eq!(empty["promote"],5.0);
        assert_eq!(empty["demote"],3.0);
    }
}


pub fn league_standing(input: &Value) -> Value {
    let leagues = league_catalog();
    let leagues = leagues.as_array().expect("league catalog is an array");
    let (level, index, division_index) = if input.get("xp").is_none() {
        let level = number(input.get("level")).floor() as i64;
        (level, (level / 3) as usize, (level % 3) as usize)
    } else {
        let xp = number(input.get("xp"));
        let mut index = 0;
        for (candidate, league) in leagues.iter().enumerate() {
            if xp >= number(league.get("min")) {
                index = candidate;
            }
        }
        let current_min = number(leagues[index].get("min"));
        let next_min = leagues
            .get(index + 1)
            .map(|next| number(next.get("min")))
            .unwrap_or(current_min + 5000.0);
        let fraction =
            (((xp - current_min) / (next_min - current_min) * 3.0).floor() as i64).min(2);
        ((index as i64) * 3 + fraction, index, fraction as usize)
    };
    let divisions = ["III", "II", "I"];
    json!({
        "lv":level,
        "i":index,
        "league":leagues[index],
        "next":leagues.get(index + 1).cloned().unwrap_or(Value::Null),
        "div":divisions.get(division_index).copied().unwrap_or("undefined")
    })
}

pub fn league_cycle(input: &Value) -> Value {
    const DAYS: f64 = 5.0;
    const DAY_MS: f64 = 86_400_000.0;
    let period_ms = DAYS * DAY_MS;
    let now = number(input.get("now"));
    let cycle_id = (now / period_ms).floor();
    let cycle_end = (cycle_id + 1.0) * period_ms;
    let cycle_fraction = (1.0 - (cycle_end - now) / period_ms).clamp(0.0, 1.0);
    let milliseconds_left = (cycle_end - now).max(0.0);
    let days_left = (milliseconds_left / DAY_MS).floor() as i64;
    let hours_left = (milliseconds_left % DAY_MS / 3_600_000.0).floor() as i64;
    let minutes_left = (milliseconds_left % 3_600_000.0 / 60_000.0).floor() as i64;
    let time_left = if days_left > 0 {
        format!("{days_left} d {hours_left} h")
    } else if hours_left > 0 {
        format!("{hours_left} h {minutes_left} min")
    } else {
        format!("{minutes_left} min")
    };
    let max_level = league_catalog()
        .as_array()
        .expect("league catalog is an array")
        .len() as i64
        * 3
        - 1;
    let level = number(input.get("level")).floor().max(0.0).min(max_level as f64);

    json!({
        "days":DAYS,
        "maxLevel":max_level,
        "id":cycle_id,
        "end":cycle_end,
        "fraction":cycle_fraction,
        "timeLeft":time_left,
        "level":level
    })
}

pub fn league_result_presentation(input: &Value) -> Value {
    let target = input.get("to").and_then(Value::as_i64).unwrap_or_default();
    let league_index = (target / 3).max(0) as usize;
    let division = ["III", "II", "I"]
        .get((target % 3).max(0) as usize)
        .copied()
        .unwrap_or("undefined");
    let league_name = league_catalog()
        .get(league_index)
        .and_then(|league| league.get("name"))
        .map(js_string)
        .unwrap_or_else(|| "undefined".to_owned());
    let rank = field_text(input, "rank");
    let up = field_text(input, "kind") == "up";
    let down = field_text(input, "kind") == "down";
    let title = if up {
        "¡Ascendiste!"
    } else if down {
        "Descendiste"
    } else {
        "Te mantienes"
    };
    let rank_text = format!("Quedaste en el puesto {rank}");
    let text = if up {
        format!("{rank_text}. Ahora estás en {league_name} {division}.")
    } else if down {
        let missed = if input.get("missed").is_some_and(truthy) {
            " y pasaste ciclos sin estudiar"
        } else {
            ""
        };
        format!(
            "{rank_text}{missed}. Ahora estás en {league_name} {division}. ¡Recupérala este ciclo!"
        )
    } else {
        format!("{rank_text}. Sigues en {league_name} {division}.")
    };
    json!({"title":title,"text":text,"up":up,"down":down,"leagueIndex":league_index})
}

pub fn monthly_challenges_catalog() -> Value {
    json!({
        "months":["enero","febrero","marzo","abril","mayo","junio","julio","agosto","septiembre","octubre","noviembre","diciembre"],
        "art":[
            ["#2b8be0","❄️"],["#e0457b","💘"],["#34a853","🍀"],["#7a6cf0","🌧️"],
            ["#e0589f","🌸"],["#f0a020","☀️"],["#e5483f","🎆"],["#12a8a0","🌊"],
            ["#2f9e5b","🎺"],["#f07318","🎃"],["#d84fa0","🕯️"],["#c0392b","🎄"]
        ]
    })
}

pub fn shop_catalog() -> Value {
    let items = json!([
        {"id":"newton","name":"Newton Aprendiz","r":0,"t":"outfit","set":{"shirt":"#8a4a26","hair":"#d6d6d6","style":2,"glass":0,"acc":0,"bg":"#6b4222"},"pass":false,"price":200},
        {"id":"leibniz","name":"Leibniz de París","r":1,"t":"outfit","set":{"shirt":"#2b70c9","hair":"#d6d6d6","style":2,"glass":2,"acc":0,"bg":"#a559d9"},"pass":false,"price":400},
        {"id":"ninja","name":"Ninja de Límites","r":2,"t":"outfit","set":{"shirt":"#12100e","hair":"#12100e","style":1,"glass":1,"acc":6,"bg":"#1899d6"},"pass":false,"price":800},
        {"id":"euler","name":"Euler Cósmico","r":2,"t":"outfit","set":{"shirt":"#1cb0f6","hair":"#3a2a20","style":1,"glass":2,"acc":0,"bg":"#131f5a","aura":"#1cb0f6"},"pass":false,"price":800},
        {"id":"lagrange","name":"Reina Lagrange","r":3,"t":"outfit","set":{"shirt":"#ff4b4b","hair":"#b5651d","style":2,"glass":0,"acc":1,"bg":"#8a1f1a","aura":"#ffc800"},"pass":false,"price":1300},
        {"id":"riemann","name":"Riemann Fantasma","r":3,"t":"outfit","set":{"shirt":"#e5e5e5","hair":"#d6d6d6","style":0,"glass":1,"acc":5,"bg":"#26263a","aura":"#9fb0b8"},"pass":false,"price":1300},
        {"id":"noether","name":"Noether Legendaria","r":4,"t":"outfit","set":{"shirt":"#ce82ff","hair":"#e8c872","style":0,"glass":2,"acc":1,"bg":"#2b0b45","aura":"#ff9ae8"},"pass":false,"price":2000},
        {"id":"gorra","name":"Gorra Roja","r":1,"t":"acc","set":{"acc":2},"pass":false,"price":400},
        {"id":"gato","name":"Orejas de gato","r":1,"t":"acc","set":{"acc":4},"pass":false,"price":400},
        {"id":"casco","name":"Casco de obra","r":2,"t":"acc","set":{"acc":3},"pass":false,"price":800},
        {"id":"halo","name":"Halo","r":3,"t":"acc","set":{"acc":5},"pass":false,"price":1300},
        {"id":"corona","name":"Corona","r":3,"t":"acc","set":{"acc":1},"pass":false,"price":1300},
        {"id":"a_brisa","name":"Aura Brisa","r":1,"t":"aura","set":{"aura":"#58cc02"},"pass":false,"price":400},
        {"id":"a_llama","name":"Aura Llamarada","r":2,"t":"aura","set":{"aura":"#ff9600"},"pass":false,"price":800},
        {"id":"a_plasma","name":"Aura Plasma","r":3,"t":"aura","set":{"aura":"#ce82ff"},"pass":false,"price":1300},
        {"id":"a_nova","name":"Aura Supernova","r":4,"t":"aura","set":{"aura":"#ffc800"},"pass":false,"price":2000},
        {"id":"p_halo","name":"Halo de Temporada","r":3,"t":"acc","set":{"acc":5,"aura":"#ffe27a"},"pass":true,"price":1300},
        {"id":"p_cosmo","name":"Cosmonauta","r":3,"t":"outfit","set":{"shirt":"#e5e5e5","hair":"#3a2a20","style":1,"glass":1,"acc":3,"bg":"#0b1d3a","aura":"#1cb0f6"},"pass":true,"price":1300},
        {"id":"p_ember","name":"Aura Brasa","r":3,"t":"aura","set":{"aura":"#ff4b4b"},"pass":true,"price":1300},
        {"id":"p_prism","name":"Prisma","r":4,"t":"outfit","set":{"shirt":"#6bfffa","hair":"#ce82ff","style":0,"glass":2,"acc":6,"bg":"#05071a","aura":"#6bfffa"},"pass":true,"price":2000},
        {"id":"p_orejas","name":"Orejas Estelares","r":4,"t":"acc","set":{"acc":4,"aura":"#ff9ae8"},"pass":true,"price":2000},
        {"id":"p_omega","name":"Omega Infinito","r":4,"t":"outfit","set":{"shirt":"#ffc800","hair":"#12100e","style":2,"glass":1,"acc":1,"bg":"#12051f","aura":"#ff9600"},"pass":true,"price":2000}
    ]);
    let sell = items
        .as_array()
        .into_iter()
        .flatten()
        .filter(|item| !item.get("pass").is_some_and(truthy))
        .cloned()
        .collect::<Vec<_>>();
    json!({
        "rarities":[
            {"n":"Común","c":"#9fb0b8"},{"n":"Poco común","c":"#58cc02"},
            {"n":"Raro","c":"#1cb0f6"},{"n":"Épico","c":"#ce82ff"},
            {"n":"Legendario","c":"#ff9600"}
        ],
        "prices":[200,400,800,1300,2000],
        "types":{"outfit":"Atuendo","acc":"Accesorio","aura":"Aura"},
        "items":items,"sell":sell,
        "levels":30,"xpPerLevel":100,"passPrice":500,"protectionPrice":200,
        "multiplierPrice":150,"healthPrice":350,"multiplierMinimum":15
    })
}

pub fn shop_item(input: &Value) -> Value {
    let id = input.get("id").unwrap_or(input);
    shop_catalog()["items"]
        .as_array()
        .and_then(|items| items.iter().find(|item| item.get("id") == Some(id)))
        .cloned()
        .unwrap_or(Value::Null)
}



/// Resuelve el estado de propiedad/equipamiento de una skin y su disponibilidad
/// con el saldo actual. Los nombres, rareza e imágenes los prepara la capa visual.
pub fn shop_item_view(input: &Value) -> Value {
    let item_id = input.get("itemId").and_then(Value::as_str).unwrap_or("");
    let item = shop_item(&json!({"id":item_id}));
    if item.is_null() {
        return Value::Null;
    }
    let state = input.get("state").unwrap_or(&Value::Null);
    let owned = state
        .get("own")
        .and_then(|owned| owned.get(item_id))
        .is_some_and(truthy);
    let profile = state.get("me").unwrap_or(&Value::Null);
    let equipped = item
        .get("set")
        .and_then(Value::as_object)
        .is_some_and(|set| set.iter().all(|(key, value)| profile.get(key) == Some(value)));
    let pass_item = truthy(item.get("pass").unwrap_or(&Value::Null));
    let gems = field_number(state, "g");
    let price = field_number(&item, "price");
    let status = if equipped {
        "equipped"
    } else if owned {
        "owned"
    } else if pass_item {
        "pass"
    } else {
        "buy"
    };
    json!({
        "id":item_id,
        "status":status,
        "owned":owned,
        "equipped":equipped,
        "pass":pass_item,
        "disabled":gems < price,
        "price":price
    })
}

#[cfg(test)]
mod shop_item_view_tests {
    use super::shop_item_view;
    use serde_json::json;

    #[test]
    fn distinguishes_available_owned_equipped_and_pass_items() {
        let owned = shop_item_view(&json!({
            "itemId":"gorra",
            "state":{"g":1000,"own":{"gorra":1},"me":{"acc":0}}
        }));
        assert_eq!(owned["status"], "owned");
        assert_eq!(owned["owned"], true);
        assert_eq!(owned["equipped"], false);
        assert_eq!(owned["disabled"], false);
        assert_eq!(owned["price"], 400.0);

        let equipped = shop_item_view(&json!({
            "itemId":"gorra",
            "state":{"g":0,"own":{"gorra":1},"me":{"acc":2}}
        }));
        assert_eq!(equipped["status"], "equipped");
        assert_eq!(equipped["equipped"], true);
        assert_eq!(equipped["disabled"], true);

        let available = shop_item_view(&json!({
            "itemId":"halo",
            "state":{"g":2000,"own":{},"me":{"acc":0}}
        }));
        assert_eq!(available["status"], "buy");
        assert_eq!(available["disabled"], false);

        let pass_item = shop_item_view(&json!({
            "itemId":"p_halo",
            "state":{"g":5000,"own":{},"me":{"acc":0}}
        }));
        assert_eq!(pass_item["status"], "pass");
        assert_eq!(pass_item["pass"], true);
    }

    #[test]
    fn rejects_unknown_items() {
        assert!(shop_item_view(&json!({
            "itemId":"not-a-skin","state":{"g":1000,"own":{},"me":{}}
        })).is_null());
    }
}


pub fn shop_reward(input: &Value) -> Value {
    let level = input
        .get("level")
        .and_then(Value::as_i64)
        .unwrap_or_default();
    let premium = input.get("premium").is_some_and(truthy);
    if premium {
        let skin = match level {
            5 => Some("p_halo"),
            10 => Some("p_cosmo"),
            15 => Some("p_ember"),
            20 => Some("p_prism"),
            25 => Some("p_orejas"),
            30 => Some("p_omega"),
            _ => None,
        };
        if let Some(id) = skin {
            return json!({"t":"skin","id":id});
        }
        if level % 5 == 0 {
            json!({"t":"mult"})
        } else if level % 7 == 0 {
            json!({"t":"prot"})
        } else {
            json!({"t":"gem","n":if level % 2 == 1 {25} else {40}})
        }
    } else if level % 10 == 0 {
        json!({"t":"prot"})
    } else if level % 4 == 0 {
        json!({"t":"hp"})
    } else {
        json!({"t":"gem","n":10 + level / 5 * 5})
    }
}



fn shop_seed(value: &str) -> u32 {
    value.chars().fold(7u32, |hash, character| {
        hash.wrapping_mul(31).wrapping_add(character as u32)
    })
}

fn rotate_shop_items(items: &[Value], date: &str, suffix: &str, count: usize) -> Vec<Value> {
    let mut ranked = items
        .iter()
        .enumerate()
        .map(|(index, item)| {
            let id = item.get("id").map(js_string).unwrap_or_default();
            let key = shop_seed(&format!("{date}{suffix}{id}")) % 9973;
            (key, index, item.get("id").cloned().unwrap_or(Value::Null))
        })
        .collect::<Vec<_>>();
    ranked.sort_by_key(|(key, index, _)| (*key, *index));
    ranked.into_iter().take(count).map(|(_, _, id)| id).collect()
}

/// Selecciona la skin destacada y las seis ofertas diarias con la misma semilla
/// determinista de la versión anterior, sin calcular el orden en JavaScript.


/// Calcula los indicadores y la disponibilidad de las ofertas de salud y mejoras
/// de la tienda. El host conserva textos adicionales, iconos y reloj visible.
pub fn shop_store_view(input: &Value) -> Value {
    let state = input.get("state").unwrap_or(&Value::Null);
    let gems = field_number(state, "g");
    let hp = field_number(state, "hp");
    let max_hp = input.get("maxHp").map(|value| number(Some(value))).unwrap_or(5.0);
    let protection = field_number(state, "prot");
    let now = field_number(input, "now");
    let multiplier_until = field_number(state, "mult");
    let multiplier_remaining = js_max(0.0, multiplier_until - now);
    let multiplier_active = multiplier_remaining > 0.0;
    let infinite = state
        .get("bp")
        .and_then(|pass| pass.get("prem"))
        .is_some_and(truthy);
    let catalog = shop_catalog();
    let health_price = field_number(&catalog, "healthPrice");
    let protection_price = field_number(&catalog, "protectionPrice");
    let multiplier_price = field_number(&catalog, "multiplierPrice");

    json!({
        "healthFull":hp >= max_hp,
        "healthPrice":health_price,
        "healthDisplayPrice":if hp >= max_hp { Value::String(String::new()) } else { json!(health_price) },
        "healthButtonText":if hp >= max_hp { "LLENAS" } else { "OBTENER POR" },
        "healthDisabled":hp >= max_hp || gems < health_price,
        "infiniteLives":infinite,
        "infiniteLivesDisabled":infinite,
        "protectionCount":protection,
        "protectionExtra":format!("{} / 2 EQUIPADOS", protection),
        "protectionMaxed":protection >= 2.0,
        "protectionButtonText":if protection >= 2.0 { "EQUIPADO" } else { "COMPRAR" },
        "protectionDisplayPrice":if protection >= 2.0 { Value::String(String::new()) } else { json!(protection_price) },
        "protectionDisabled":protection >= 2.0 || gems < protection_price,
        "protectionButtonClass":if protection >= 2.0 { "sbtn" } else { "sbtn buy" },
        "multiplierActive":multiplier_active,
        "multiplierRemaining":multiplier_remaining,
        "multiplierButtonText":if multiplier_active { "AÑADIR" } else { "OBTENER" },
        "multiplierPrice":multiplier_price,
        "multiplierDisabled":gems < multiplier_price
    })
}

#[cfg(test)]
mod shop_store_view_tests {
    use super::shop_store_view;
    use serde_json::json;

    #[test]
    fn models_health_protection_and_multiplier_availability() {
        let active = shop_store_view(&json!({
            "state":{"g":500,"hp":2,"prot":1,"mult":61000,"bp":{"prem":true}},
            "now":1000,"maxHp":5
        }));
        assert_eq!(active["healthFull"], false);
        assert_eq!(active["healthPrice"], 350.0);
        assert_eq!(active["healthButtonText"], "OBTENER POR");
        assert_eq!(active["healthDisabled"], false);
        assert_eq!(active["infiniteLives"], true);
        assert_eq!(active["infiniteLivesDisabled"], true);
        assert_eq!(active["protectionExtra"], "1 / 2 EQUIPADOS");
        assert_eq!(active["protectionButtonText"], "COMPRAR");
        assert_eq!(active["protectionDisabled"], false);
        assert_eq!(active["multiplierActive"], true);
        assert_eq!(active["multiplierRemaining"], 60000.0);
        assert_eq!(active["multiplierButtonText"], "AÑADIR");

        let exhausted = shop_store_view(&json!({
            "state":{"g":10,"hp":5,"prot":2,"mult":0,"bp":{"prem":false}},
            "now":1000,"maxHp":5
        }));
        assert_eq!(exhausted["healthButtonText"], "LLENAS");
        assert_eq!(exhausted["healthDisplayPrice"], "");
        assert_eq!(exhausted["healthDisabled"], true);
        assert_eq!(exhausted["infiniteLives"], false);
        assert_eq!(exhausted["protectionButtonText"], "EQUIPADO");
        assert_eq!(exhausted["protectionDisplayPrice"], "");
        assert_eq!(exhausted["protectionDisabled"], true);
        assert_eq!(exhausted["multiplierActive"], false);
        assert_eq!(exhausted["multiplierDisabled"], true);
    }
}


pub fn shop_rotation(input: &Value) -> Value {
    let date = input.get("date").map(js_string).unwrap_or_else(|| "undefined".to_owned());
    let catalog = shop_catalog();
    let sell = catalog.get("sell").and_then(Value::as_array).cloned().unwrap_or_default();
    let featured_pool = sell
        .iter()
        .filter(|item| field_number(item, "r") >= 3.0)
        .cloned()
        .collect::<Vec<_>>();
    let featured = rotate_shop_items(&featured_pool, &date, "f", 1);
    let featured_id = featured.first().cloned().unwrap_or(Value::Null);
    let daily_pool = sell
        .iter()
        .filter(|item| item.get("id") != Some(&featured_id))
        .cloned()
        .collect::<Vec<_>>();
    let daily = rotate_shop_items(&daily_pool, &date, "d", 6);
    json!({"featured":featured_id,"daily":daily})
}



/// Calcula el modelo del pase de batalla: nivel, progreso de EXP y estado de
/// reclamación de sus 60 recompensas. El host solo agrega los iconos visuales.
pub fn shop_pass_view(input: &Value) -> Value {
    let pass = input.get("pass").unwrap_or(&Value::Null);
    let xp = field_number(input, "xp");
    let gems = field_number(input, "gems");
    let base = field_number(pass, "base");
    let catalog = shop_catalog();
    let level_count = field_number(&catalog, "levels");
    let xp_per_level = field_number(&catalog, "xpPerLevel").max(1.0);
    let level = js_min(level_count, ((xp - base) / xp_per_level).floor());
    let into = (xp - base) % xp_per_level;
    let percent = if level >= level_count {
        100.0
    } else {
        into / xp_per_level * 100.0
    };
    let premium = truthy(pass.get("prem").unwrap_or(&Value::Null));
    let claimed = pass.get("got").unwrap_or(&Value::Null);
    let mut rows = Vec::new();

    for number in 1..=(level_count.max(0.0) as usize) {
        let n = number as f64;
        let active = level >= n;
        let mut cells = Vec::with_capacity(2);
        for is_premium in [false, true] {
            let prefix = if is_premium { "p" } else { "f" };
            let claim_key = format!("{prefix}{number}");
            let already_claimed = claimed
                .get(&claim_key)
                .is_some_and(truthy);
            let locked = is_premium && !premium;
            let ready = active && !already_claimed && !locked;
            let state = if already_claimed {
                "got"
            } else if ready {
                "ready"
            } else {
                "wait"
            };
            let mark = if already_claimed {
                "✓"
            } else if locked {
                "🔒"
            } else {
                ""
            };
            let reward = shop_reward(&json!({"level":number,"premium":is_premium}));
            cells.push(json!({
                "premium":is_premium,
                "state":state,
                "disabled":!ready,
                "claim":ready,
                "claimKey":claim_key,
                "mark":mark,
                "reward":reward
            }));
        }
        rows.push(json!({"level":number,"active":active,"cells":cells}));
    }

    let summary = if level >= level_count {
        "¡Pase completado!".to_owned()
    } else {
        format!(
            "{} / {} EXP para el nivel {}. Ganas EXP con cada lección.",
            into,
            xp_per_level,
            level + 1.0
        )
    };

    json!({
        "level":level,
        "levelCount":level_count,
        "percent":percent,
        "summary":summary,
        "premium":premium,
        "canBuy":gems >= field_number(&catalog, "passPrice"),
        "price":field_number(&catalog, "passPrice"),
        "rows":rows
    })
}

#[cfg(test)]
mod shop_pass_view_tests {
    use super::shop_pass_view;
    use serde_json::json;

    #[test]
    fn builds_pass_progress_and_claim_states_from_the_battle_pass_data() {
        let view = shop_pass_view(&json!({
            "pass":{"base":0,"prem":true,"got":{"f1":true,"p1":false}},
            "xp":250,"gems":800
        }));
        assert_eq!(view["level"], 2.0);
        assert_eq!(view["levelCount"], 30.0);
        assert_eq!(view["percent"], 50.0);
        assert_eq!(view["summary"], "50 / 100 EXP para el nivel 3. Ganas EXP con cada lección.");
        assert_eq!(view["premium"], true);
        assert_eq!(view["canBuy"], true);
        assert_eq!(view["price"], 500.0);
        assert_eq!(view["rows"].as_array().unwrap().len(), 30);
        assert_eq!(view["rows"][0]["cells"][0]["state"], "got");
        assert_eq!(view["rows"][0]["cells"][0]["claim"], false);
        assert_eq!(view["rows"][0]["cells"][1]["state"], "ready");
        assert_eq!(view["rows"][0]["cells"][1]["claimKey"], "p1");
        assert_eq!(view["rows"][1]["active"], true);
        assert_eq!(view["rows"][2]["active"], false);
    }

    #[test]
    fn locks_premium_rewards_and_marks_the_pass_complete() {
        let view = shop_pass_view(&json!({
            "pass":{"base":0,"prem":false,"got":{}},
            "xp":3000,"gems":0
        }));
        assert_eq!(view["level"], 30.0);
        assert_eq!(view["percent"], 100.0);
        assert_eq!(view["summary"], "¡Pase completado!");
        assert_eq!(view["canBuy"], false);
        assert_eq!(view["rows"][29]["cells"][0]["claim"], true);
        assert_eq!(view["rows"][29]["cells"][1]["state"], "wait");
        assert_eq!(view["rows"][29]["cells"][1]["mark"], "🔒");
    }
}


fn shop_charge(gems: &mut f64, price: f64) -> bool {
    if *gems < price || price < 0.0 {
        return false;
    }
    *gems -= price;
    true
}

/// Aplica acciones de la tienda como una transición atómica: valida saldo,
/// propiedad y desbloqueos, actualiza el estado y devuelve el efecto visual.
pub fn apply_shop_action(input: &Value) -> Value {
    let mut state = input.get("state").cloned().unwrap_or_else(|| json!({}));
    if !state.is_object() {
        state = json!({});
    }
    let mut bp = state.get("bp").cloned().unwrap_or_else(|| json!({"base":0,"prem":false,"got":{}}));
    if !bp.is_object() {
        bp = json!({"base":0,"prem":false,"got":{}});
    }
    let action = input.get("action").and_then(Value::as_str).unwrap_or("");
    let now = field_number(input, "now");
    let max_hp = input.get("maxHp").map(|value| number(Some(value))).unwrap_or(5.0);
    let catalog = shop_catalog();
    let mut gems = field_number(&state, "g");
    let mut accepted = false;
    let mut reason = Value::Null;
    let mut effect = Value::Null;
    let mut item_result = Value::Null;
    let mut reward_result = Value::Null;

    match action {
        "hp" => {
            let price = field_number(&catalog, "healthPrice");
            if shop_charge(&mut gems, price) {
                shop_store_number(&mut state, "hp", max_hp);
                accepted = true;
                effect = json!("hp");
            } else {
                reason = json!("insufficient_gems");
            }
        }
        "prot" => {
            let current = field_number(&state, "prot");
            if current >= 2.0 {
                reason = json!("protection_limit");
            } else if shop_charge(&mut gems, field_number(&catalog, "protectionPrice")) {
                shop_store_number(&mut state, "prot", current + 1.0);
                accepted = true;
                effect = json!("prot");
            } else {
                reason = json!("insufficient_gems");
            }
        }
        "mult" => {
            if shop_charge(&mut gems, field_number(&catalog, "multiplierPrice")) {
                let current = field_number(&state, "mult");
                let duration = field_number(&catalog, "multiplierMinimum") * 60_000.0;
                shop_store_number(&mut state, "mult", js_max(now, current) + duration);
                accepted = true;
                effect = json!("mult");
            } else {
                reason = json!("insufficient_gems");
            }
        }
        "passbuy" => {
            if truthy(bp.get("prem").unwrap_or(&Value::Null)) {
                reason = json!("already_premium");
            } else if shop_charge(&mut gems, field_number(&catalog, "passPrice")) {
                shop_store_number(&mut bp, "prem", 1.0);
                accepted = true;
                effect = json!("passbuy");
            } else {
                reason = json!("insufficient_gems");
            }
        }
        "reset" => {
            let mut me = state.get("me").and_then(Value::as_object).cloned().unwrap_or_default();
            me.insert("acc".to_owned(), json!(0));
            me.insert("aura".to_owned(), json!(""));
            shop_store_object(&mut state, "me", me);
            accepted = true;
            effect = json!("reset");
        }
        "buy" | "equip" => {
            let item_id = input.get("itemId").and_then(Value::as_str).unwrap_or("");
            let item = shop_item(&json!({"id":item_id}));
            if item.is_null() {
                reason = json!("unknown_item");
            } else {
                let mut owned = state.get("own").and_then(Value::as_object).cloned().unwrap_or_default();
                let is_owned = owned.get(item_id).is_some_and(truthy);
                if action == "buy" {
                    if is_owned {
                        reason = json!("already_owned");
                    } else if truthy(item.get("pass").unwrap_or(&Value::Null)) {
                        reason = json!("pass_item");
                    } else if shop_charge(&mut gems, field_number(&item, "price")) {
                        owned.insert(item_id.to_owned(), json!(1));
                        shop_store_object(&mut state, "own", owned);
                        accepted = true;
                        effect = json!("buy");
                        item_result = item;
                    } else {
                        reason = json!("insufficient_gems");
                    }
                } else if !is_owned {
                    reason = json!("not_owned");
                } else {
                    let mut me = state.get("me").and_then(Value::as_object).cloned().unwrap_or_default();
                    if let Some(set) = item.get("set").and_then(Value::as_object) {
                        for (key, value) in set {
                            me.insert(key.clone(), value.clone());
                        }
                    }
                    shop_store_object(&mut state, "me", me);
                    accepted = true;
                    effect = json!("equip");
                    item_result = item;
                }
            }
        }
        "claim" => {
            let claim_key = input.get("claimKey").and_then(Value::as_str).unwrap_or("");
            let bytes = claim_key.as_bytes();
            let premium = bytes.first() == Some(&b'p');
            let valid_prefix = premium || bytes.first() == Some(&b'f');
            let level_number = std::str::from_utf8(bytes.get(1..).unwrap_or_default())
                .ok()
                .and_then(|value| value.parse::<i64>().ok())
                .unwrap_or(0);
            let xp = field_number(&state, "xp");
            let base = field_number(&bp, "base");
            let xp_per_level = field_number(&catalog, "xpPerLevel").max(1.0);
            let max_level = field_number(&catalog, "levels") as i64;
            let level = (((xp - base) / xp_per_level).floor() as i64).clamp(0, max_level);
            let already_claimed = bp
                .get("got")
                .and_then(|got| got.get(claim_key))
                .is_some_and(truthy);
            if !valid_prefix || level_number < 1 || level_number > max_level {
                reason = json!("invalid_claim");
            } else if level_number > level {
                reason = json!("level_locked");
            } else if premium && !truthy(bp.get("prem").unwrap_or(&Value::Null)) {
                reason = json!("premium_locked");
            } else if already_claimed {
                reason = json!("already_claimed");
            } else {
                let reward = shop_reward(&json!({"level":level_number,"premium":premium}));
                if let Some(got) = bp.as_object_mut() {
                    if !got.get("got").is_some_and(Value::is_object) {
                        got.insert("got".to_owned(), json!({}));
                    }
                    if let Some(claims) = got.get_mut("got").and_then(Value::as_object_mut) {
                        claims.insert(claim_key.to_owned(), json!(1));
                    }
                }
                let reward_type = reward.get("t").and_then(Value::as_str).unwrap_or("");
                match reward_type {
                    "gem" => {
                        let amount = field_number(&reward, "n");
                        gems += amount;
                        let mut counters = state.get("c").and_then(Value::as_object).cloned().unwrap_or_default();
                        let current = counters.get("gem").map(|value| number(Some(value))).unwrap_or(0.0);
                        counters.insert("gem".to_owned(), json!(current + amount));
                        shop_store_object(&mut state, "c", counters);
                    }
                    "hp" => shop_store_number(&mut state, "hp", max_hp),
                    "prot" => {
                        let current = field_number(&state, "prot");
                        shop_store_number(&mut state, "prot", current + 1.0);
                    }
                    "mult" => {
                        let current = field_number(&state, "mult");
                        let duration = field_number(&catalog, "multiplierMinimum") * 60_000.0;
                        shop_store_number(&mut state, "mult", js_max(now, current) + duration);
                    }
                    "skin" => {
                        if let Some(id) = reward.get("id").and_then(Value::as_str) {
                            let mut owned = state.get("own").and_then(Value::as_object).cloned().unwrap_or_default();
                            owned.insert(id.to_owned(), json!(1));
                            shop_store_object(&mut state, "own", owned);
                        }
                    }
                    _ => {}
                }
                bp = bp.clone();
                accepted = true;
                effect = json!("claim");
                reward_result = reward;
            }
        }
        _ => reason = json!("unknown_action"),
    }

    if accepted {
        shop_store_number(&mut state, "g", gems);
        shop_store_object(
            &mut state,
            "bp",
            bp.as_object().cloned().unwrap_or_default(),
        );
    }
    json!({
        "accepted":accepted,"reason":reason,"effect":effect,
        "item":item_result,"reward":reward_result,"state":state
    })
}

fn shop_store_number(state: &mut Value, key: &str, value: f64) {
    if let Some(object) = state.as_object_mut() {
        object.insert(key.to_owned(), json!(value));
    }
}

fn shop_store_object(state: &mut Value, key: &str, value: serde_json::Map<String, Value>) {
    if let Some(object) = state.as_object_mut() {
        object.insert(key.to_owned(), Value::Object(value));
    }
}

#[cfg(test)]
mod shop_action_tests {
    use super::{apply_shop_action, shop_rotation};
    use serde_json::json;

    #[test]
    fn purchases_and_equips_items_as_atomic_state_transitions() {
        let initial = json!({
            "g":1000,"hp":2,"prot":0,"mult":0,"xp":0,
            "own":{},"me":{"shirt":"#111","acc":0},"bp":{"base":0,"prem":false,"got":{}},"c":{}
        });
        let bought = apply_shop_action(&json!({
            "action":"buy","state":initial,"itemId":"gorra","now":1000,"maxHp":5
        }));
        assert_eq!(bought["accepted"], true);
        assert_eq!(bought["state"]["g"].as_f64(), Some(600.0));
        assert_eq!(bought["state"]["own"]["gorra"], 1);
        assert_eq!(bought["item"]["id"], "gorra");

        let equipped = apply_shop_action(&json!({
            "action":"equip","state":bought["state"],"itemId":"gorra","now":1000,"maxHp":5
        }));
        assert_eq!(equipped["accepted"], true);
        assert_eq!(equipped["state"]["me"]["acc"], 2);
        assert_eq!(equipped["state"]["me"]["shirt"], "#111");
        assert_eq!(equipped["state"]["g"], 600.0);
    }

    #[test]
    fn rejects_insufficient_funds_and_protected_items() {
        let state = json!({"g":100,"own":{},"me":{},"bp":{"base":0,"prem":false,"got":{}}});
        let poor = apply_shop_action(&json!({
            "action":"buy","state":state,"itemId":"gorra","now":1000,"maxHp":5
        }));
        assert_eq!(poor["accepted"], false);
        assert_eq!(poor["reason"], "insufficient_gems");
        assert_eq!(poor["state"]["g"], 100.0);

        let pass_item = apply_shop_action(&json!({
            "action":"buy","state":{"g":10000,"own":{},"me":{}},
            "itemId":"p_halo","now":1000,"maxHp":5
        }));
        assert_eq!(pass_item["accepted"], false);
        assert_eq!(pass_item["reason"], "pass_item");
    }

    #[test]
    fn claims_rewards_once_and_updates_battle_pass_and_counters() {
        let state = json!({
            "g":0,"hp":1,"prot":0,"mult":0,"xp":500,
            "own":{},"me":{},"c":{},
            "bp":{"base":0,"prem":true,"got":{}}
        });
        let claimed = apply_shop_action(&json!({
            "action":"claim","state":state,"claimKey":"p5","now":1000,"maxHp":5
        }));
        assert_eq!(claimed["accepted"], true);
        assert_eq!(claimed["state"]["own"]["p_halo"], 1);
        assert_eq!(claimed["state"]["bp"]["got"]["p5"], 1);
        assert_eq!(claimed["reward"]["id"], "p_halo");

        let repeated = apply_shop_action(&json!({
            "action":"claim","state":claimed["state"],"claimKey":"p5","now":1000,"maxHp":5
        }));
        assert_eq!(repeated["accepted"], false);
        assert_eq!(repeated["reason"], "already_claimed");
    }

    #[test]
    fn applies_health_protection_and_multiplier_purchases() {
        let initial = json!({"g":1000,"hp":1,"prot":0,"mult":500000,"bp":{"base":0,"prem":false,"got":{}}});
        let hp = apply_shop_action(&json!({"action":"hp","state":initial,"now":1000,"maxHp":5}));
        assert_eq!(hp["state"]["hp"], 5.0);
        assert_eq!(hp["state"]["g"], 650.0);

        let prot = apply_shop_action(&json!({"action":"prot","state":hp["state"],"now":1000,"maxHp":5}));
        assert_eq!(prot["state"]["prot"], 1.0);
        assert_eq!(prot["state"]["g"], 450.0);

        let mult = apply_shop_action(&json!({"action":"mult","state":prot["state"],"now":1000,"maxHp":5}));
        assert_eq!(mult["state"]["mult"], 1400000.0);
        assert_eq!(mult["state"]["g"], 300.0);
    }

    #[test]
    fn daily_shop_rotation_is_deterministic_and_excludes_the_featured_item() {
        let first = shop_rotation(&json!({"date":"2027-01-01"}));
        let second = shop_rotation(&json!({"date":"2027-01-01"}));
        assert_eq!(first, second);
        assert_eq!(first["daily"].as_array().unwrap().len(), 6);
        let featured = first["featured"].as_str().unwrap();
        assert!(!first["daily"].as_array().unwrap().iter().any(|id| id == featured));
    }
}


pub fn secret_gem_reward() -> Value {
    json!(5)
}

pub fn secret_discovery(input: &Value) -> Value {
    let landmark = input.get("landmark").unwrap_or(&Value::Null);
    let name = landmark
        .get("talk")
        .and_then(|talk| talk.get("n"))
        .filter(|name| truthy(name));
    let valid_secret = field_text(landmark, "kind") == "egg" && name.is_some();
    let found = valid_secret
        && name.is_some_and(|name| {
            input
                .get("eggs")
                .and_then(|eggs| eggs.get(js_string(name).as_str()))
                .is_some_and(truthy)
        });
    json!({
        "eligible":valid_secret && !found,
        "found":found,
        "count":js_object_key_count(input.get("eggs")),
        "gems":5
    })
}

pub fn render_stats(input: &Value) -> Value {
    let badge = escape_html(&field_text(input, "badge"));
    let level = escape_html(&field_text(input, "level"));
    let streak = escape_html(&field_text(input, "streak"));
    let gems = escape_html(&field_text(input, "gems"));
    let infinite = input.get("infinite").is_some_and(truthy);
    let health = if infinite {
        "<b class=\"r inf\" title=\"Pase Élite: vidas ilimitadas\">∞</b>".to_owned()
    } else {
        format!(
            "<b class=\"r\">{}</b>",
            escape_html(&field_text(input, "hp"))
        )
    };
    let hp_label = if infinite {
        "Vidas ilimitadas (Pase Élite)"
    } else {
        "Vidas"
    };
    json!(format!(
        "<button class=\"si\" data-pop=\"course\" aria-label=\"Mis programas educativos\"><span class=\"crs\">{badge}</span><b>{level}</b></button><button class=\"si\" data-pop=\"streak\" aria-label=\"Racha\"><span class=\"fl\" id=\"fl\">🔥</span> <b class=\"y\">{streak}</b></button><button class=\"si\" data-pop=\"gems\" aria-label=\"Gemas\">💎 <b class=\"b\">{gems}</b></button><button class=\"si\" data-pop=\"hp\" aria-label=\"{hp_label}\">❤️ {health}</button>"
    ))
}

pub fn render_banner(input: &Value) -> Value {
    let stage = input
        .get("etapa")
        .filter(|value| truthy(value))
        .map(|value| format!("ETAPA {}, ", escape_html(&js_string(value))))
        .unwrap_or_default();
    json!(format!(
        "<div><button class=\"back\" aria-label=\"Volver\"><svg width=\"16\" height=\"16\" viewBox=\"0 0 16 16\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M14 8H2M7 3L2 8l5 5\"/></svg><span>{stage}UNIDAD {}, SECCIÓN {}</span></button><h2>{}</h2></div><button class=\"guide\" data-guide=\"{}\">📓 GUÍA</button>",
        escape_html(&field_text(input, "n")),
        escape_html(&field_text(input, "section")),
        escape_html(&field_text(input, "title")),
        escape_html(&field_text(input, "id"))
    ))
}

pub fn render_quests(input: &Value) -> Value {
    let quests = input
        .get("quests")
        .and_then(Value::as_array)
        .into_iter()
        .flatten()
        .map(|quest| {
            let icon = escape_html(&field_text(quest, "icon"));
            let text = escape_html(&field_text(quest, "text"));
            let done = quest.get("done").is_some_and(truthy);
            let done_mark = if done { " ✓" } else { "" };
            let numerator = field_number(quest, "v");
            let denominator = field_number(quest, "n");
            let width = (numerator / denominator * 100.0).to_string();
            let color = if done { ";background:var(--g)" } else { "" };
            format!("<div class=\"q1\"><span class=\"ic\">{icon}</span><div>{text}{done_mark}<div class=\"bar\"><i style=\"width:{width}%{color}\"></i></div></div></div>")
        })
        .collect::<String>();
    json!(format!(
        "<h3>Desafíos del día</h3>{quests}<button class=\"q-more\" data-view=\"challenges\">VER TODOS</button>"
    ))
}

pub fn render_league(input: &Value) -> Value {
    let badge = input
        .get("badgeHtml")
        .and_then(Value::as_str)
        .unwrap_or_default();
    let league = escape_html(&field_text(input, "league"));
    let division = escape_html(&field_text(input, "division"));
    let from = number(input.get("from")).max(0.0) as usize;
    let rows = input
        .get("rows")
        .and_then(Value::as_array)
        .into_iter()
        .flatten()
        .enumerate()
        .map(|(index, row)| {
            let me = row.get("me").is_some_and(truthy);
            let class = if me { " me" } else { "" };
            format!(
                "<button class=\"lr lrb{class}\" data-player=\"{}\"><span>#{}</span><span>{}</span><b>⚡ {}</b></button>",
                escape_html(&field_text(row, "id")),
                from + index + 1,
                escape_html(&field_text(row, "n")),
                escape_html(&field_text(row, "xp"))
            )
        })
        .collect::<String>();
    json!(format!(
        "<h3 class=\"lh\">{badge} Liga {league} {division}</h3>{rows}"
    ))
}

pub fn render_path_pop(input: &Value) -> Value {
    let title = escape_html(&field_text(input, "title"));
    let id = escape_html(&field_text(input, "id"));
    if input.get("locked").is_some_and(truthy) {
        return json!(format!(
            "<div class=\"pop closed\" data-id=\"{id}\"><h3>{title}</h3><p class=\"cl\">🔒 CERRADO</p><p class=\"ds\">{}</p></div>",
            escape_html(&field_text(input, "description"))
        ));
    }

    let intro_node = input.get("introNode").is_some_and(truthy);
    let intro_unseen = input.get("introUnseen").is_some_and(truthy);
    let boss = input.get("boss").is_some_and(truthy);
    let sub = if intro_node {
        "Animación introductoria".to_owned()
    } else if intro_unseen {
        "Cinemática introductoria · historia y conceptos".to_owned()
    } else if boss {
        "Jefe final de la sección · respuestas abiertas".to_owned()
    } else if input.get("real").is_some_and(truthy) {
        "Ejercicio de la vida real".to_owned()
    } else if input.get("hasLessons").is_some_and(truthy) {
        let completed = number(input.get("completedCount")).max(0.0) as usize;
        let lesson_count = number(input.get("lessonCount")).max(0.0) as usize;
        format!(
            "Lección {} de {lesson_count}",
            (completed + 1).min(lesson_count)
        )
    } else {
        let index = number(input.get("nodeIndex")).max(0.0) as usize + 1;
        let count = number(input.get("nodeCount")).max(0.0) as usize;
        format!("Lección {index} de {count}")
    };
    let mut xp = if intro_node {
        30
    } else {
        number(input.get("exerciseCount")).max(0.0) as usize * 10
            + if intro_unseen { 30 } else { 0 }
    };
    if boss {
        xp += 20;
    }
    let action = if input.get("done").is_some_and(truthy) {
        "REPASAR"
    } else if boss {
        "¡A LUCHAR!"
    } else {
        "EMPEZAR"
    };
    json!(format!(
        "<div class=\"pop\" data-id=\"{id}\"><h3>{title}</h3><p>{}</p><button class=\"pgo\">{action} +{xp} EXP</button></div>",
        escape_html(&sub)
    ))
}

pub fn render_path_skip(input: &Value) -> Value {
    json!(format!(
        "<div class=\"nw skipw\"><div class=\"sbub\">¿SALTAR AQUÍ?</div><button class=\"node skip\" aria-label=\"Saltar a la Unidad {}, Sección {} con una prueba\"><svg width=\"34\" height=\"34\" viewBox=\"0 0 24 24\" fill=\"currentColor\" aria-hidden=\"true\"><path d=\"M3 5.5v13a1 1 0 0 0 1.6.8l8-6.5a1 1 0 0 0 0-1.6l-8-6.5A1 1 0 0 0 3 5.5zm9 0v13a1 1 0 0 0 1.6.8l8-6.5a1 1 0 0 0 0-1.6l-8-6.5A1 1 0 0 0 12 5.5z\"/></svg></button></div>",
        escape_html(&field_text(input, "n")),
        escape_html(&field_text(input, "section"))
    ))
}

pub fn render_quiz_question(input: &Value) -> Value {
    let total = number(input.get("total"));
    let progress = if total > 0.0 {
        (number(input.get("done")) / total * 100.0)
            .round()
            .clamp(0.0, 100.0)
    } else {
        0.0
    };
    json!(format!(
        "<div class=\"qzt\"><button class=\"x\" aria-label=\"Salir de la prueba\">✕</button><div class=\"prog\"><i style=\"width:{progress}%\"></i></div></div><div class=\"qzm\"><div class=\"qzb\">{}</div><div class=\"qzs\">{}</div></div><div class=\"qzname\">{}</div><div class=\"rbox qzbody\"></div><div class=\"qzbar\"><button class=\"big\" disabled>COMPROBAR</button></div>",
        field_text(input, "bullHtml"),
        escape_html(&field_text(input, "question")),
        escape_html(&field_text(input, "title"))
    ))
}

pub fn render_quiz_feedback(input: &Value) -> Value {
    let correct = input.get("correct").is_some_and(truthy);
    let (label, action) = if correct {
        ("¡Correcto!", "CONTINUAR")
    } else {
        ("Incorrecto", "CONTINUAR")
    };
    json!(format!(
        "<div class=\"qzfb\"><b>{label}</b><p>{}</p></div><button class=\"big\">{action}</button>",
        if correct {
            String::new()
        } else {
            escape_html(&field_text(input, "why"))
        }
    ))
}

pub fn render_quiz_finish(input: &Value) -> Value {
    json!(format!(
        "<div class=\"qzend\"><div class=\"qzbl\">{}</div><h1></h1><p class=\"mu\"></p><button class=\"big\"></button></div>",
        field_text(input, "bullHtml")
    ))
}

pub fn render_theory_card(input: &Value) -> Value {
    let total = number(input.get("total")).max(0.0);
    let done = number(input.get("done")).max(0.0);
    let shown = input.get("shown").is_some_and(truthy);
    let progress = if total > 0.0 {
        (done / total * 100.0).clamp(0.0, 100.0)
    } else {
        0.0
    };
    let answer = if shown {
        format!(
            "<div class=\"th-a\"><small class=\"th-k\">RESPUESTA</small><p class=\"th-ans\">{}</p><small class=\"th-k\">POR QUÉ</small><p class=\"th-why\">{}</p></div>",
            escape_html(&field_text(input, "answer")),
            escape_html(&field_text(input, "why"))
        )
    } else {
        String::new()
    };
    let action = if shown {
        let grades = input
            .get("grades")
            .and_then(Value::as_array)
            .into_iter()
            .flatten()
            .map(|grade| {
                let number = escape_html(&field_text(grade, "g"));
                format!(
                    "<button class=\"th-g g{number}\" data-g=\"{number}\"><b>{}</b><small>{}</small></button>",
                    escape_html(&field_text(grade, "label")),
                    escape_html(&field_text(grade, "hint"))
                )
            })
            .collect::<String>();
        format!(
            "<p class=\"mu th-ask\">¿Qué tal te fue?</p><div class=\"th-grades\">{grades}</div>"
        )
    } else {
        "<button class=\"big wide\" data-a=\"show\">MOSTRAR RESPUESTA</button>".into()
    };
    json!(format!(
        "<button class=\"plink back\" data-a=\"back\">← PRACTICAR</button><div class=\"th-prog\" role=\"progressbar\" aria-valuemin=\"0\" aria-valuemax=\"{}\" aria-valuenow=\"{}\"><i style=\"width:{progress}%\"></i></div><article class=\"th-card\"><small class=\"th-k\">PREGUNTA · intenta recordarla antes de mirar</small><h2 class=\"th-q\">{}</h2>{answer}</article>{action}",
        total as usize,
        done as usize,
        escape_html(&field_text(input, "question"))
    ))
}

pub fn render_theory_end(input: &Value) -> Value {
    let total = number(input.get("total")).max(0.0) as usize;
    let repeated = number(input.get("repeated")).max(0.0) as usize;
    let (title, text) = if total == 0 {
        (
            "No hay tarjetas por ahora",
            "Completa lecciones en Aprender y aquí aparecerá la teoría que ya viste.".to_string(),
        )
    } else {
        let card_word = if total == 1 { "tarjeta" } else { "tarjetas" };
        let repeat_text = if repeated == 0 {
            String::new()
        } else {
            format!("{repeated} volverán pronto. ")
        };
        (
            "¡Sesión de teoría completa!",
            format!(
                "Repasaste {total} {card_word}. {repeat_text}Las demás reaparecerán cuando estés por olvidarlas."
            ),
        )
    };
    json!(format!(
        "<button class=\"plink back\" data-a=\"back\">← PRACTICAR</button><div class=\"th-end\"><div class=\"cbig\">🧠</div><h2>{title}</h2><p class=\"mu\">{text}</p><button class=\"big wide\" data-a=\"back\">LISTO</button></div>"
    ))
}

pub fn render_skip_intro(input: &Value) -> Value {
    let name = escape_html(&field_text(input, "name"));
    let total = number(input.get("total")).max(0.0) as usize;
    let max_wrong = number(input.get("maxWrong")).max(0.0) as usize;
    let text = if total == 0 {
        "Esta vez no hay preguntas que hacer: puedes saltar directo.".to_string()
    } else {
        let error_word = if max_wrong == 1 { "error" } else { "errores" };
        format!(
            "{total} preguntas sobre lo que te saltarás · máximo {max_wrong} {error_word} · sin tutor IA ni vidas."
        )
    };
    json!(format!(
        "<div class=\"skm\"><div class=\"skb\">{}<svg class=\"skd\" width=\"170\" height=\"70\" viewBox=\"0 0 170 70\" aria-hidden=\"true\"><ellipse cx=\"85\" cy=\"42\" rx=\"80\" ry=\"24\" style=\"fill:var(--unit-d)\"/><ellipse cx=\"85\" cy=\"34\" rx=\"80\" ry=\"24\" style=\"fill:var(--unit)\"/><path d=\"M68 34l12 9 22-16\" fill=\"none\" stroke=\"#fff\" stroke-width=\"7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></svg></div><h1>¡Supera esta prueba para saltar a la {name}!</h1><p class=\"mu\">{text}</p></div><div class=\"skf\"><button class=\"sklater\">QUIZÁ MÁS TARDE</button><button class=\"skgo\">EMPECEMOS</button></div>",
        field_text(input, "bullHtml")
    ))
}

pub fn render_path_unit(input: &Value) -> Value {
    let place = escape_html(&field_text(input, "place"));
    let hero = escape_html(&field_text(input, "hero"));
    let note = escape_html(&field_text(input, "note"));
    let nodes = input
        .get("nodes")
        .and_then(Value::as_array)
        .into_iter()
        .flatten()
        .enumerate()
        .map(|(index, _)| {
            let offset = [0, -90, -120, -50, 40, 0][index % 6];
            format!(
                "<div class=\"nw\" style=\"margin-left:{offset}px\"><button class=\"node\"></button></div>"
            )
        })
        .collect::<String>();
    json!(format!(
        "<div class=\"mark\"><b>{place} · {hero}</b><small>{note}</small></div>{nodes}"
    ))
}

pub fn render_next_stage(input: &Value) -> Value {
    let is_open = input.get("isOpen").is_some_and(truthy);
    let name = field_text(input, "name");
    let heading = format!("{}{}", if is_open { "" } else { "🔒 " }, escape_html(&name));
    let action = if is_open {
        format!("IR A LA {}", name.to_uppercase())
    } else {
        "¿SALTAR AQUÍ?".to_owned()
    };
    json!(format!(
        "<section class=\"nextstage\"><span>¿Qué sigue después?</span><h3>{heading}</h3><p>{}</p><button>{}</button></section>",
        escape_html(&field_text(input, "about")),
        escape_html(&action)
    ))
}

pub fn render_previous_stage(stage: &Value) -> Value {
    json!(format!(
        "<button class=\"prevstage\">← Etapa {}</button>",
        escape_html(&js_string(stage))
    ))
}



/// Calcula el estado de un nodo de la ruta con la misma semántica de progreso
/// usada por el cliente: lecciones completadas, cantidad total y siguiente id.
pub fn path_node_status(input: &Value) -> Value {
    let node = input.get("node").unwrap_or(&Value::Null);
    let progress = input.get("progress").unwrap_or(&Value::Null);
    let lesson_ids = node
        .get("lessons")
        .filter(|value| truthy(value))
        .and_then(Value::as_array)
        .cloned()
        .unwrap_or_else(|| vec![node.get("lessonId").cloned().unwrap_or(Value::Null)]);
    let completed_count = lesson_ids
        .iter()
        .filter(|lesson_id| {
            progress
                .get(js_property_key(lesson_id))
                .is_some_and(truthy)
        })
        .count();
    let done = completed_count == lesson_ids.len();
    let next_id = lesson_ids
        .iter()
        .find(|lesson_id| {
            !progress
                .get(js_property_key(lesson_id))
                .is_some_and(truthy)
        })
        .cloned()
        .or_else(|| lesson_ids.first().cloned())
        .unwrap_or(Value::Null);

    json!({
        "lessonIds":lesson_ids,
        "lessonCount":lesson_ids.len(),
        "completedCount":completed_count,
        "done":done,
        "nextId":next_id
    })
}

#[cfg(test)]
mod path_node_status_tests {
    use super::path_node_status;
    use serde_json::json;

    #[test]
    fn reports_partial_and_completed_multi_lesson_nodes() {
        let node = json!({"lessons":["lesson-a","lesson-b","lesson-c"]});
        let partial = path_node_status(&json!({
            "node":node,"progress":{"lesson-a":true,"lesson-c":false}
        }));
        assert_eq!(partial["lessonIds"], json!(["lesson-a","lesson-b","lesson-c"]));
        assert_eq!(partial["lessonCount"], 3);
        assert_eq!(partial["completedCount"], 1);
        assert_eq!(partial["done"], false);
        assert_eq!(partial["nextId"], "lesson-b");

        let complete = path_node_status(&json!({
            "node":node,"progress":{
                "lesson-a":true,"lesson-b":true,"lesson-c":true
            }
        }));
        assert_eq!(complete["completedCount"], 3);
        assert_eq!(complete["done"], true);
        assert_eq!(complete["nextId"], "lesson-a");
    }

    #[test]
    fn supports_legacy_single_lesson_nodes() {
        let status = path_node_status(&json!({
            "node":{"lessonId":"legacy-lesson"},
            "progress":{"legacy-lesson":true}
        }));
        assert_eq!(status["lessonIds"], json!(["legacy-lesson"]));
        assert_eq!(status["lessonCount"], 1);
        assert_eq!(status["completedCount"], 1);
        assert_eq!(status["done"], true);
        assert_eq!(status["nextId"], "legacy-lesson");
    }
}


fn path_node_done(node: &Value, progress: &Value) -> bool {
    let lesson_ids = node
        .get("lessons")
        .filter(|value| truthy(value))
        .and_then(Value::as_array);
    match lesson_ids {
        Some(lesson_ids) => lesson_ids
            .iter()
            .all(|lesson_id| progress.get(js_property_key(lesson_id)).is_some_and(truthy)),
        None => node
            .get("lessonId")
            .and_then(|lesson_id| progress.get(js_property_key(lesson_id)))
            .is_some_and(truthy),
    }
}

fn path_unit_done(unit: &Value, progress: &Value) -> bool {
    unit.get("nodes")
        .and_then(Value::as_array)
        .is_some_and(|nodes| nodes.iter().all(|node| path_node_done(node, progress)))
}

fn path_unit_started(unit: &Value, progress: &Value) -> bool {
    unit.get("nodes")
        .and_then(Value::as_array)
        .is_some_and(|nodes| {
            nodes.iter().any(|node| {
                let lesson_ids = node
                    .get("lessons")
                    .filter(|value| truthy(value))
                    .and_then(Value::as_array);
                match lesson_ids {
                    Some(lesson_ids) => lesson_ids.iter().any(|lesson_id| {
                        progress.get(js_property_key(lesson_id)).is_some_and(truthy)
                    }),
                    None => node
                        .get("lessonId")
                        .and_then(|lesson_id| progress.get(js_property_key(lesson_id)))
                        .is_some_and(truthy),
                }
            })
        })
}

pub fn path_stage_view(input: &Value) -> Value {
    let units = input
        .get("units")
        .and_then(Value::as_array)
        .map(Vec::as_slice)
        .unwrap_or_default();
    let progress = input.get("progress").unwrap_or(&Value::Null);
    let stages = units.iter().filter_map(|unit| unit.get("etapa")).fold(
        Vec::<Value>::new(),
        |mut stages, stage| {
            if !stages.contains(stage) {
                stages.push(stage.clone());
            }
            stages
        },
    );
    let open = stages
        .iter()
        .enumerate()
        .filter_map(|(index, stage)| {
            let first_unit_index = units
                .iter()
                .position(|unit| unit.get("etapa") == Some(stage))
                .unwrap_or(0);
            let unlocked = index == 0
                || units[..first_unit_index]
                    .iter()
                    .all(|unit| path_unit_done(unit, progress))
                || units
                    .iter()
                    .filter(|unit| unit.get("etapa") == Some(stage))
                    .any(|unit| path_unit_started(unit, progress));
            unlocked.then_some(stage)
        })
        .collect::<Vec<_>>();
    let requested = input.get("picked").unwrap_or(&Value::Null);
    let stage = open
        .iter()
        .find(|stage| **stage == requested)
        .copied()
        .or_else(|| open.last().copied());
    let stage_index = stage.and_then(|stage| stages.iter().position(|item| item == stage));
    let previous = stage_index
        .filter(|index| *index > 0)
        .map(|index| stages[index - 1].clone())
        .unwrap_or(Value::Null);
    let next_stage = stage_index.and_then(|index| stages.get(index + 1));
    let next = next_stage.and_then(|next_stage| {
        units
            .iter()
            .find(|unit| unit.get("etapa") == Some(next_stage))
            .cloned()
    });
    let shown = stage.map_or_else(Vec::new, |stage| {
        units
            .iter()
            .filter(|unit| unit.get("etapa") == Some(stage))
            .cloned()
            .collect()
    });

    json!({
        "shown": shown,
        "etapa": stage.cloned().unwrap_or(Value::Null),
        "prev": previous,
        "next": next,
        "nextOpen": next_stage.is_some_and(|next_stage| open.contains(&next_stage))
    })
}

fn practice_percent(value: Option<&Value>) -> u64 {
    let value = number(value);
    if !value.is_finite() {
        return 0;
    }
    (value.clamp(0.0, 1.0) * 100.0).round() as u64
}



/// Construye el modelo de presentación de Practicar a partir del dominio del estudiante.
/// La capa web aporta solo señales del navegador (vidas, invitado, duelo y estado de carga).
pub fn practice_home_model(input: &Value) -> Value {
    let topics = input.get("topics").and_then(Value::as_array).cloned().unwrap_or_default();
    let weak = input.get("weak").and_then(Value::as_array).cloned().unwrap_or_default();
    let summary = input.get("summary").unwrap_or(&Value::Null);
    let theory = input.get("theory").unwrap_or(&Value::Null);
    let report = input.get("report").unwrap_or(&Value::Null);
    let has_weaknesses = !weak.is_empty();
    let active = !topics.is_empty()
        || (field_number(report,"activeSubjects") > 0.0 && field_number(input,"planCount") > 0.0);
    let low_health = truthy(input.get("lowHealth").unwrap_or(&Value::Null));

    let title = if has_weaknesses {
        "Refuerza tus puntos débiles"
    } else if active {
        "¡Vas muy bien!"
    } else {
        "Aún no hay nada que reforzar"
    };
    let subtitle = if has_weaknesses {
        let topic = weak[0].get("title").map(js_string).unwrap_or_else(||"undefined".to_owned());
        format!("Hoy toca: {}{}",topic,if low_health {" · y recupera vidas"} else {""})
    } else if active {
        "No detectamos puntos débiles. Haz un repaso rápido.".to_owned()
    } else {
        "Completa una lección en Aprender y vuelve aquí".to_owned()
    };

    let weak_view = weak.into_iter().map(|topic| {
        let issue = topic.get("weakness").and_then(Value::as_str).unwrap_or("");
        let (explanation,icon) = match issue {
            "errors" => ("Fallas seguido al primer intento","🎯"),
            "forgetting" => ("Ya se te está olvidando","⏰"),
            "slow" => ("Aciertas, pero con mucho esfuerzo","🐢"),
            "hints" => ("Dependes de las pistas","💡"),
            "declining" => ("Vas bajando últimamente","📉"),
            "unsure" => ("Aún hay pocos datos: practica más","🔎"),
            _ => ("","")
        };
        let mut view = topic.as_object().cloned().unwrap_or_default();
        view.insert("explanation".to_owned(),json!(explanation));
        view.insert("icon".to_owned(),json!(icon));
        Value::Object(view)
    }).collect::<Vec<_>>();

    let cached_plan = input.get("cachedPlanText").filter(|value|truthy(value));
    let local_plan = input.get("localPlanText").filter(|value|truthy(value));
    let plan_text = if active {
        cached_plan.or(local_plan).cloned().unwrap_or_else(||json!(""))
    } else {
        json!("")
    };
    let retained_now = summary.get("retainedNow").filter(|value|!value.is_null());
    let retained_in_7 = summary.get("retainedIn7").filter(|value|!value.is_null());

    json!({
        "title":title,
        "subtitle":subtitle,
        "hasWeaknesses":has_weaknesses,
        "active":active,
        "lowHealth":low_health,
        "guest":input.get("guest").is_some_and(truthy),
        "duelEnabled":input.get("duelEnabled").is_some_and(truthy),
        "theoryTotal":theory.get("total").cloned().unwrap_or_else(||json!(0)),
        "theoryDue":theory.get("due").cloned().unwrap_or_else(||json!(0)),
        "theoryFresh":theory.get("fresh").cloned().unwrap_or_else(||json!(0)),
        "planText":plan_text,
        "showRetention":retained_now.is_some(),
        "retainedNow":retained_now.cloned().unwrap_or_else(||json!(0)),
        "retainedIn7":retained_in_7.cloned().unwrap_or_else(||json!(0)),
        "coachBusy":input.get("coachBusy").is_some_and(truthy),
        "aiPlan":input.get("cachedAiPlan").is_some_and(truthy),
        "weak":weak_view
    })
}

#[cfg(test)]
mod practice_home_model_tests {
    use super::practice_home_model;
    use serde_json::json;

    #[test]
    fn composes_weakness_copy_retention_and_cached_coach_plan() {
        let model = practice_home_model(&json!({
            "topics":[{"title":"Álgebra"}],
            "weak":[{"title":"Álgebra","weakness":"errors","priority":0.9}],
            "summary":{"retainedNow":0.86,"retainedIn7":0.62},
            "theory":{"total":12,"due":3,"fresh":2},
            "report":{"activeSubjects":1},
            "planCount":1,
            "lowHealth":true,"guest":false,"duelEnabled":true,
            "coachBusy":true,"cachedPlanText":"• Plan guardado","cachedAiPlan":true,
            "localPlanText":"• Plan local"
        }));
        assert_eq!(model["title"],"Refuerza tus puntos débiles");
        assert_eq!(model["subtitle"],"Hoy toca: Álgebra · y recupera vidas");
        assert_eq!(model["active"],true);
        assert_eq!(model["hasWeaknesses"],true);
        assert_eq!(model["weak"][0]["explanation"],"Fallas seguido al primer intento");
        assert_eq!(model["weak"][0]["icon"],"🎯");
        assert_eq!(model["planText"],"• Plan guardado");
        assert_eq!(model["showRetention"],true);
        assert_eq!(model["retainedNow"],0.86);
        assert_eq!(model["retainedIn7"],0.62);
        assert_eq!(model["theoryDue"],3);
        assert_eq!(model["coachBusy"],true);
        assert_eq!(model["aiPlan"],true);
    }

    #[test]
    fn uses_local_plan_for_active_students_and_empty_state_when_no_activity_exists() {
        let active = practice_home_model(&json!({
            "topics":[{"title":"A"}],"weak":[],"summary":{"retainedNow":null},
            "theory":{"total":0,"due":0,"fresh":0},"report":{"activeSubjects":1},
            "planCount":1,"localPlanText":"• Plan local"
        }));
        assert_eq!(active["title"],"¡Vas muy bien!");
        assert_eq!(active["subtitle"],"No detectamos puntos débiles. Haz un repaso rápido.");
        assert_eq!(active["planText"],"• Plan local");
        assert_eq!(active["showRetention"],false);

        let empty = practice_home_model(&json!({
            "topics":[],"weak":[],"summary":{},"theory":{},
            "report":{"activeSubjects":0},"planCount":0,
            "localPlanText":"Este texto no debe mostrarse"
        }));
        assert_eq!(empty["title"],"Aún no hay nada que reforzar");
        assert_eq!(empty["subtitle"],"Completa una lección en Aprender y vuelve aquí");
        assert_eq!(empty["active"],false);
        assert_eq!(empty["planText"],"");
    }
}


pub fn render_practice_home(input: &Value) -> Value {
    let has = input.get("hasWeaknesses").is_some_and(truthy);
    let active = input.get("active").is_some_and(truthy);
    let low = input.get("lowHealth").is_some_and(truthy);
    let duel_enabled = input.get("duelEnabled").is_some_and(truthy);
    let guest = input.get("guest").is_some_and(truthy);
    let theory_total = input.get("theoryTotal").is_some_and(truthy);
    let mut html = format!(
        "<h1 class=\"ph\">Practicar</h1><h2 class=\"pr-h\">Repaso de hoy</h2><section class=\"pr-hero\"><div class=\"pr-copy\"><h3>{}</h3><p>{}</p></div>",
        escape_html(&field_text(input, "title")),
        escape_html(&field_text(input, "subtitle"))
    );
    if has {
        html.push_str("<button class=\"pr-go\" data-review-top>EMPEZAR</button>");
    } else if active {
        html.push_str("<button class=\"pr-go\" data-review-quick>REPASO RÁPIDO</button>");
    }
    if low {
        html.push_str("<button class=\"pr-go\" data-hearts>PRACTICAR +1 ❤️</button>");
    }
    html.push_str("<span class=\"pr-mascot\" aria-hidden=\"true\">🐂</span></section><div class=\"pr-modes\">");

    let theory_description = if number(input.get("theoryDue")) > 0.0 {
        format!(
            "{} por repasar",
            escape_html(&field_text(input, "theoryDue"))
        )
    } else if number(input.get("theoryFresh")) > 0.0 {
        format!(
            "{} nuevas",
            number(input.get("theoryFresh")).min(4.0) as u64
        )
    } else {
        "Completa lecciones primero".to_owned()
    };
    html.push_str(&format!(
        "<button class=\"pr-mode\" data-mode=\"theory\"{}><span aria-hidden=\"true\">📚</span><b>Teoría</b><small>{theory_description}</small></button>",
        if theory_total { "" } else { " disabled" }
    ));
    let duel_description = if guest {
        "Necesitas una cuenta"
    } else if duel_enabled {
        "Mismo problema, gana el más rápido"
    } else {
        "Aún no disponible en este programa"
    };
    html.push_str(&format!(
        "<button class=\"pr-mode\" data-mode=\"duel\"{}><span aria-hidden=\"true\">⚔️</span><b>Duelo 1vs1</b><small>{duel_description}</small></button></div>",
        if duel_enabled { "" } else { " disabled" }
    ));

    if active {
        html.push_str(&format!(
            "<h2 class=\"pr-h\">Tu plan de hoy</h2><section class=\"pr-plan\"><p class=\"pr-plan-t\" id=\"pr-plan-t\">{}</p>",
            escape_html(&field_text(input, "planText"))
        ));
        if input.get("showRetention").is_some_and(truthy) {
            let now = practice_percent(input.get("retainedNow"));
            let week = practice_percent(input.get("retainedIn7"));
            html.push_str(&format!(
                "<div class=\"pr-meter\" aria-label=\"Retención estimada\"><div><span>Hoy</span><div class=\"pr-bar\"><i style=\"width:{now}%\"></i></div><b>{now} %</b></div><div><span>En 7 días sin repasar</span><div class=\"pr-bar low\"><i style=\"width:{week}%\"></i></div><b>{week} %</b></div></div>"
            ));
        }
        let coach_busy = input.get("coachBusy").is_some_and(truthy);
        let ai_plan = input.get("aiPlan").is_some_and(truthy);
        html.push_str(&format!(
            "<button class=\"pr-ai\" data-coach{}>{}</button><small class=\"pr-priv\">A la IA solo se envían cifras agregadas por tema (porcentajes y conteos), nunca tus respuestas ni datos personales.</small></section>",
            if coach_busy { " disabled" } else { "" },
            if ai_plan {
                "🤖 Plan de la IA · volver a pedir"
            } else {
                "🤖 Mejorar mi plan con IA"
            }
        ));
    }

    if has {
        html.push_str("<h2 class=\"pr-h\">Tus puntos débiles</h2><div class=\"pr-list\">");
        if let Some(topics) = input.get("weak").and_then(Value::as_array) {
            for topic in topics {
                let lesson_ids = topic
                    .get("lessonIds")
                    .and_then(Value::as_array)
                    .into_iter()
                    .flatten()
                    .map(js_string)
                    .collect::<Vec<_>>()
                    .join(",");
                let strength = practice_percent(topic.get("strength"));
                html.push_str(&format!(
                    "<button class=\"pr-card\" data-review-lessons=\"{}\"><span class=\"pr-txt\"><b>{}</b><small>{} · dominas ~{strength} %</small></span><span class=\"pr-art\" aria-hidden=\"true\">{}</span></button>",
                    escape_html(&lesson_ids),
                    escape_html(&field_text(topic, "title")),
                    escape_html(&field_text(topic, "explanation")),
                    escape_html(&field_text(topic, "icon"))
                ));
            }
        }
        html.push_str("</div>");
    }
    json!(html)
}

pub fn render_challenges(input: &Value) -> Value {
    let month = input.get("month").unwrap_or(&Value::Null);
    let name = escape_html(&field_text(month, "name"));
    let left = number(month.get("left")).max(0.0) as u64;
    let goal = number(month.get("goal"));
    let count = number(month.get("n"));
    let shown = count.min(goal);
    let percent = if goal > 0.0 {
        (count / goal * 100.0).min(100.0)
    } else {
        0.0
    };
    let day_label = if left == 0 {
        "ÚLTIMO DÍA".to_owned()
    } else if left == 1 {
        "1 DÍA".to_owned()
    } else {
        format!("{left} DÍAS")
    };
    let monthly_heading = if month.get("done").is_some_and(truthy) {
        "¡Completaste el desafío!".to_owned()
    } else {
        format!(
            "Completa {} desafíos del día",
            escape_html(&field_text(month, "goal"))
        )
    };
    let clock = input
        .get("clockHtml")
        .and_then(Value::as_str)
        .unwrap_or_default();
    let monthly = format!(
        "<section class=\"mon\" style=\"--mc:{}\" aria-label=\"Desafío mensual\"><span class=\"pill\">{}</span><h2>Desafío de {name}</h2><div class=\"tl\">{clock}<span>{day_label}</span></div><div class=\"mbox\"><h3>{monthly_heading}</h3><div class=\"mbar\" role=\"progressbar\" aria-valuemin=\"0\" aria-valuemax=\"{}\" aria-valuenow=\"{}\"><i style=\"width:{percent}%\"></i><span>{} / {}</span><div class=\"mdl\">{}</div></div></div></section>",
        escape_html(&field_text(month, "color")),
        name.to_uppercase(),
        escape_html(&field_text(month, "goal")),
        shown,
        shown,
        escape_html(&field_text(month, "goal")),
        input.get("currentMedalHtml").and_then(Value::as_str).unwrap_or_default()
    );
    let time_left = escape_html(&field_text(input, "timeLeft"));
    let quests = input
        .get("quests")
        .and_then(Value::as_array)
        .into_iter()
        .flatten()
        .map(|quest| {
            let done = quest.get("done").is_some_and(truthy);
            let state = escape_html(&field_text(quest, "state"));
            let done_class = if done { " ok" } else { "" };
            let width = number(quest.get("v")) / number(quest.get("n")) * 100.0;
            let state_title = escape_html(&field_text(quest, "title"));
            let chest = quest.get("chestHtml").and_then(Value::as_str).unwrap_or_default();
            let reward = if state == "ready" {
                format!(
                    "<small>+{} 💎</small>",
                    escape_html(&field_text(quest, "gems"))
                )
            } else {
                String::new()
            };
            format!(
                "<div class=\"qr{done_class}\"><span class=\"qi\" aria-hidden=\"true\">{}</span><div class=\"qb\"><div class=\"qt\">{}</div><div class=\"qbar\" role=\"progressbar\" aria-valuemin=\"0\" aria-valuemax=\"{}\" aria-valuenow=\"{}\"><i style=\"width:{width}%\"></i><span>{} / {}</span></div></div><button class=\"chest {state}\" data-claim=\"{}\" {} title=\"{state_title}\" aria-label=\"{state_title}\">{chest}{reward}</button></div>",
                escape_html(&field_text(quest, "icon")),
                escape_html(&field_text(quest, "text")),
                escape_html(&field_text(quest, "n")),
                escape_html(&field_text(quest, "shown")),
                escape_html(&field_text(quest, "shown")),
                escape_html(&field_text(quest, "n")),
                escape_html(&field_text(quest, "slot")),
                if state == "ready" { "" } else { "disabled" }
            )
        })
        .collect::<String>();
    let medals = render_month_medals(input.get("medals"));
    let main = format!(
        "{monthly}<div class=\"dh\"><h2>Desafíos del día</h2><span class=\"tleft\" id=\"tleft\">{clock}<span>{time_left}</span></span></div><div class=\"dq\">{quests}</div><div class=\"panel medals inmain\">{medals}</div>"
    );
    json!({"main":main,"medals":medals})
}

fn render_month_medals(input: Option<&Value>) -> String {
    let mut html = String::from("<h3>Medallas mensuales</h3>");
    if let Some(rows) = input.and_then(Value::as_array) {
        for row in rows {
            let next = row.get("next").is_some_and(truthy);
            html.push_str(&format!(
                "<div class=\"mr{}\">{}<div><b>{}</b>{}</div></div>",
                if next { " next" } else { "" },
                row.get("medalHtml")
                    .and_then(Value::as_str)
                    .unwrap_or_default(),
                escape_html(&field_text(row, "title")),
                row.get("subtitle")
                    .filter(|value| truthy(value))
                    .map(|value| format!("<small>{}</small>", escape_html(&js_string(value))))
                    .unwrap_or_default()
            ));
        }
    }
    html
}

pub fn render_achievements_shell(input: &Value) -> Value {
    let done = escape_html(&field_text(input, "doneText"));
    let total = escape_html(&field_text(input, "totalText"));
    let gems = escape_html(&field_text(input, "gemsText"));
    let percent = number(input.get("percent"));
    let circumference = 2.0 * std::f64::consts::PI * 34.0;
    let dash = circumference * percent / 100.0;
    let difficulties = input
        .get("difficulties")
        .and_then(Value::as_array)
        .into_iter()
        .flatten()
        .map(|difficulty| {
            let index = escape_html(&field_text(difficulty, "index"));
            let color = escape_html(&field_text(difficulty, "color"));
            let selected = difficulty.get("selected").is_some_and(truthy);
            format!(
                "<button class=\"dchip{}\" data-diff=\"{index}\" style=\"--dc:{color}\" aria-pressed=\"{selected}\">{}<span>{}</span><small>{}/{}</small></button>",
                if selected { " sel" } else { "" },
                difficulty.get("faceHtml").and_then(Value::as_str).unwrap_or_default(),
                escape_html(&field_text(difficulty, "name")),
                escape_html(&field_text(difficulty, "won")),
                escape_html(&field_text(difficulty, "total"))
            )
        })
        .collect::<String>();
    let categories = input
        .get("categories")
        .and_then(Value::as_array)
        .into_iter()
        .flatten()
        .map(|category| {
            let key = escape_html(&field_text(category, "key"));
            let selected = category.get("selected").is_some_and(truthy);
            format!(
                "<button class=\"cat{}\" data-cat=\"{key}\" aria-pressed=\"{selected}\">{} {} <small>{}</small></button>",
                if selected { " sel" } else { "" },
                escape_html(&field_text(category, "icon")),
                escape_html(&field_text(category, "name")),
                escape_html(&field_text(category, "count"))
            )
        })
        .collect::<String>();
    json!(format!(
        "<h1 class=\"ph\">Logros</h1><div class=\"ahero\"><svg viewBox=\"0 0 80 80\" width=\"92\" height=\"92\" role=\"img\" aria-label=\"{done} de {total} logros\"><circle cx=\"40\" cy=\"40\" r=\"34\" fill=\"none\" stroke=\"var(--line)\" stroke-width=\"9\"/><circle cx=\"40\" cy=\"40\" r=\"34\" fill=\"none\" stroke=\"var(--y)\" stroke-width=\"9\" stroke-linecap=\"round\" stroke-dasharray=\"{dash} {circumference}\" transform=\"rotate(-90 40 40)\"/><text x=\"40\" y=\"46\" text-anchor=\"middle\" font-size=\"17\" font-weight=\"900\" fill=\"var(--tx)\" font-family=\"Nunito,sans-serif\">{}%</text></svg><div><h2>{done} de {total} logros</h2><p>Has ganado <b>{gems} 💎</b> con ellos.</p></div></div><div class=\"dchips\" role=\"group\" aria-label=\"Filtrar por dificultad\">{difficulties}</div><div class=\"afil\"><input class=\"inp\" id=\"aq\" type=\"search\" placeholder=\"Buscar logros…\" aria-label=\"Buscar logros\" autocomplete=\"off\" value=\"{}\"><select id=\"as\" aria-label=\"Estado\"><option value=\"all\">Todos</option><option value=\"on\">Desbloqueados</option><option value=\"off\">Pendientes</option></select><select id=\"ao\" aria-label=\"Orden\"><option value=\"cat\">Orden del catálogo</option><option value=\"diff\">Por dificultad</option><option value=\"close\">Más cerca de lograrse</option><option value=\"recent\">Recientes</option></select></div><div class=\"cats\" role=\"group\" aria-label=\"Filtrar por categoría\">{categories}</div><div class=\"alist\" id=\"alist\" aria-live=\"polite\"></div><div id=\"amore\"></div>",
        percent.floor(),
        escape_html(&field_text(input, "query"))
    ))
}

pub fn render_achievement_results(input: &Value) -> Value {
    let mut list = String::new();
    if let Some(items) = input.get("items").and_then(Value::as_array) {
        for item in items {
            let hidden = item.get("hidden").is_some_and(truthy);
            let unlocked = item.get("unlocked").is_some_and(truthy);
            let is_new = item.get("isNew").is_some_and(truthy);
            let color = escape_html(&field_text(item, "color"));
            let face = item
                .get("faceHtml")
                .and_then(Value::as_str)
                .unwrap_or_default();
            let body = if hidden {
                "<h3>???</h3><p>Logro secreto. Descúbrelo mientras aprendes.</p>".to_owned()
            } else {
                let mut body = format!(
                    "<h3>{}</h3><p>{}</p>",
                    escape_html(&field_text(item, "name")),
                    escape_html(&field_text(item, "description"))
                );
                if unlocked {
                    body.push_str(&format!(
                        "<small class=\"when\">Desbloqueado el {}</small>",
                        escape_html(&field_text(item, "date"))
                    ));
                } else if let Some(progress) = item.get("progress").filter(|value| !value.is_null())
                {
                    let width = number(progress.get("width"));
                    body.push_str(&format!(
                        "<div class=\"ap\" role=\"progressbar\" aria-valuemin=\"0\" aria-valuemax=\"{}\" aria-valuenow=\"{}\"><i style=\"width:{width}%\"></i><span>{} / {}</span></div>",
                        escape_html(&field_text(progress, "max")),
                        escape_html(&field_text(progress, "value")),
                        escape_html(&field_text(progress, "valueText")),
                        escape_html(&field_text(progress, "maxText"))
                    ));
                }
                body
            };
            let difficulty = if hidden {
                "Secreto".to_owned()
            } else {
                escape_html(&field_text(item, "difficulty"))
            };
            let reward = if hidden {
                "?".to_owned()
            } else {
                format!("💎 {}", escape_html(&field_text(item, "gems")))
            };
            list.push_str(&format!(
                "<article class=\"ach{}{}\" style=\"--dc:{color}\"><div class=\"fc\">{face}</div><div class=\"am\">{body}</div><div class=\"ar\"><span class=\"dn\">{difficulty}</span><b>{} {reward}</b>{}</div></article>",
                if unlocked { " on" } else { "" },
                if is_new { " new" } else { "" },
                if unlocked { "✓" } else { "" },
                if is_new { "<em>NUEVO</em>" } else { "" }
            ));
        }
    }
    if list.is_empty() && input.get("empty").is_some_and(truthy) {
        list.push_str("<p class=\"aempty\">Ningún logro coincide con estos filtros.</p>");
    }
    let remaining = number(input.get("remaining")).max(0.0) as usize;
    let more = if remaining > 0 {
        format!("<button class=\"big\" id=\"more\">Mostrar más ({remaining})</button>")
    } else {
        String::new()
    };
    json!({"list":list,"more":more})
}

pub fn render_settings(input: &Value) -> Value {
    let mut html = String::from(
        "<h1 class=\"ph\">Preferencias</h1><h2 class=\"sh\">Idioma de la interfaz</h2><div class=\"language-settings\"><div id=\"settings-language-picker\"></div><p class=\"mu note\">Catálogo de ",
    );
    html.push_str(&escape_html(&field_text(input, "languageCount")));
    html.push_str(" registros ISO 639-3. Esta cifra identifica lenguas y variantes catalogadas; no significa que haya 7,910 traducciones. La traducción automática usa un servicio en línea gratuito que admite unas 130 lenguas; la calidad varía según el idioma.</p></div><h2 class=\"sh\">Traducción automática</h2><label class=\"fld\">Dirección del servicio de traducción<input class=\"inp\" id=\"trurl\" value=\"");
    html.push_str(&escape_html(&field_text(input, "translationUrl")));
    html.push_str("\" placeholder=\"/api/translation\" autocomplete=\"url\"></label><p class=\"mu note\">Los textos se traducen en el servidor de BiblioCode con una API en línea gratuita y se guardan en una caché compartida: cada texto se traduce una sola vez para todos. No necesitas instalar nada. La selección de un idioma no garantiza que el servicio lo admita.</p><div class=\"srow2\"><button class=\"big\" data-act=\"translation-save\">Guardar traducción</button><button class=\"pbtn\" data-act=\"translation-test\">Comprobar servicio e idiomas</button><button class=\"pbtn\" data-act=\"translation-all\">Traducir todas las lecciones</button><span id=\"trst\" class=\"mu\"></span></div><h2 class=\"sh\">Experiencia en lecciones</h2>");
    let switches = [
        (
            "sfx",
            "Efectos de sonido",
            "Sonidos al acertar, fallar y abrir cofres.",
        ),
        (
            "music",
            "Música de fondo",
            "Música tranquila en las lecciones y música de jefe en los jefes finales.",
        ),
        (
            "anim",
            "Animaciones",
            "Confeti y movimiento. Apágalo si prefieres una interfaz más quieta.",
        ),
        (
            "msg",
            "Mensajes de motivación",
            "Felicitaciones como «¡Excelente!» al responder bien.",
        ),
        (
            "ai",
            "Botón de Tutor IA",
            "Muestra el botón del tutor dentro de las lecciones.",
        ),
    ];
    let prefs = input.get("switches").unwrap_or(&Value::Null);
    for (key, title, description) in switches {
        let enabled = prefs.get(key).is_some_and(truthy);
        html.push_str(&format!(
            "<div class=\"opt\"><div><b>{title}</b><small>{description}</small></div><button class=\"tg{}\" role=\"switch\" aria-checked=\"{enabled}\" aria-label=\"{title}\" data-sw=\"{key}\"><i></i></button></div>",
            if enabled { " on" } else { "" }
        ));
    }
    html.push_str("<h2 class=\"sh\">Apariencia</h2><label class=\"sl2\"><b>Modo oscuro</b><select id=\"theme\"><option value=\"auto\">PREDETERMINADO</option><option value=\"dark\">OSCURO</option><option value=\"light\">CLARO</option></select></label><h2 class=\"sh\">Tutor IA local (Ollama / API compatible con OpenAI)</h2><label class=\"fld\">Dirección local o endpoint compatible<input class=\"inp\" id=\"tu\" value=\"");
    html.push_str(&escape_html(&field_text(input, "tutorUrl")));
    html.push_str("\" autocomplete=\"off\"></label><label class=\"fld\">Modelo<input class=\"inp\" id=\"tm\" value=\"");
    html.push_str(&escape_html(&field_text(input, "tutorModel")));
    html.push_str("\" autocomplete=\"off\"></label><label class=\"fld\">Clave API personal (opcional)<input class=\"inp\" id=\"tk\" type=\"password\" value=\"");
    html.push_str(&escape_html(&field_text(input, "key")));
    html.push_str("\" autocomplete=\"off\"></label><p class=\"mu note\">La clave es opcional y se guarda únicamente en este navegador. Para el modo local habitual, deja este campo vacío y ejecuta Ollama en este mismo equipo.</p><div class=\"srow2\"><button class=\"big\" data-act=\"tutor\">Guardar</button><button class=\"pbtn\" data-act=\"test\">Probar conexión</button><span id=\"tst\" class=\"mu\"></span></div><h2 class=\"sh\">Tus datos</h2><p class=\"mu note\">Todo se guarda en este navegador. Exporta una copia para cambiar de dispositivo.</p><div class=\"srow2\"><button class=\"pbtn\" data-act=\"export\">Exportar progreso</button><button class=\"pbtn\" data-act=\"import\">Importar</button><input type=\"file\" id=\"imp\" accept=\"application/json\" hidden></div><div class=\"srow2\"><button class=\"pbtn danger\" data-act=\"reset\">");
    html.push_str(if input.get("resetArmed").is_some_and(truthy) {
        "¿SEGURO? TOCA DE NUEVO"
    } else {
        "REINICIAR PROGRESO"
    });
    html.push_str("</button></div><h2 class=\"sh\">Cuenta</h2><p class=\"mu note\">");
    if input.get("guest").is_some_and(truthy) {
        html.push_str("Estás como invitado.");
    } else {
        html.push_str("Sesión de <b>");
        html.push_str(&escape_html(&field_text(input, "name")));
        html.push_str("</b>");
        let email = input
            .get("email")
            .and_then(Value::as_str)
            .unwrap_or_default();
        if !email.is_empty() {
            html.push_str(" (");
            html.push_str(&escape_html(email));
            html.push(')');
        }
        html.push('.');
    }
    html.push_str("</p><div class=\"srow2\"><button class=\"pbtn\" data-act=\"logout\">CERRAR SESIÓN</button>");
    if !input.get("guest").is_some_and(truthy) {
        html.push_str(
            "<button class=\"pbtn danger\" data-act=\"delete-account\">BORRAR MI CUENTA</button>",
        );
    }
    html.push_str("</div><div class=\"links\"><button data-view=\"profile\">Perfil</button><button data-view=\"achievements\">Logros</button><button data-view=\"shop\">Tienda</button><button data-view=\"leagues\">Ligas</button></div>");
    json!(html)
}

pub fn render_guide(input: &Value) -> Value {
    let back = "<button class=\"gback\" data-view=\"learn\"><svg width=\"18\" height=\"18\" viewBox=\"0 0 16 16\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M14 8H2M7 3L2 8l5 5\"/></svg><span>Regresar</span></button>";
    if !input.get("hasGuide").is_some_and(truthy) {
        return json!(format!(
            "{back}<p class=\"aempty\">Esta unidad aún no tiene guía.</p>"
        ));
    }
    json!(format!(
        "{back}<hr class=\"phr\"><div class=\"ghero\"><div class=\"gimg\" style=\"--u:{}\">{}<span>📖</span></div><div><h1>Guía de la sección {}</h1><p>{}. {}</p><small class=\"mu\">{}</small></div></div><hr class=\"phr\"><input class=\"inp\" id=\"gq\" type=\"search\" placeholder=\"Buscar en el diccionario…\" aria-label=\"Buscar en la guía\" autocomplete=\"off\"><div id=\"gbody\"></div>",
        escape_html(&field_text(input, "color")),
        input.get("avatarHtml").and_then(Value::as_str).unwrap_or_default(),
        escape_html(&field_text(input, "section")),
        escape_html(&field_text(input, "unitTitle")),
        escape_html(&field_text(input, "intro")),
        escape_html(&field_text(input, "place"))
    ))
}

pub fn render_guide_body(input: &Value) -> Value {
    let mut html = String::new();
    if let Some(terms) = input.get("terms").and_then(Value::as_array) {
        if !terms.is_empty() {
            html.push_str("<h3 class=\"gl\">CONCEPTOS CLAVE</h3>");
            for term in terms {
                let title = escape_html(&field_text(term, "title"));
                let description = escape_html(&field_text(term, "description"));
                let say = escape_html(&format!(
                    "{}. {}",
                    field_text(term, "title"),
                    field_text(term, "description")
                ));
                html.push_str(&format!(
                    "<div class=\"gb\"><button class=\"spk\" data-say=\"{say}\" aria-label=\"Escuchar {title}\">🔊</button><div><b class=\"gt\">{title}</b>"
                ));
                let formula = term
                    .get("formula")
                    .and_then(Value::as_str)
                    .unwrap_or_default();
                if !formula.is_empty() {
                    html.push_str(&format!("<code>{}</code>", escape_html(formula)));
                }
                html.push_str(&format!("<p>{description}</p></div></div>"));
            }
        }
    }
    if let Some(facts) = input.get("facts").and_then(Value::as_array) {
        if !facts.is_empty() {
            html.push_str("<h3 class=\"gl\">DATOS CURIOSOS</h3>");
            for fact in facts {
                html.push_str(&format!(
                    "<div class=\"gb fact\"><span class=\"gi\">💡</span><p>{}</p></div>",
                    escape_html(&js_string(fact))
                ));
            }
        }
    }
    if let Some(events) = input.get("timeline").and_then(Value::as_array) {
        if !events.is_empty() {
            html.push_str("<h3 class=\"gl\">LÍNEA DEL TIEMPO</h3><div class=\"tl2\">");
            for event in events {
                let values = event.as_array();
                let year = values
                    .and_then(|values| values.first())
                    .map(js_string)
                    .unwrap_or_default();
                let text = values
                    .and_then(|values| values.get(1))
                    .map(js_string)
                    .unwrap_or_default();
                html.push_str(&format!(
                    "<div class=\"te\"><span class=\"ty\">{}</span><p>{}</p></div>",
                    escape_html(&year),
                    escape_html(&text)
                ));
            }
            html.push_str("</div>");
        }
    }
    if html.is_empty() {
        html.push_str("<p class=\"aempty\">Nada coincide con tu búsqueda.</p>");
    }
    json!(html)
}

fn guide_search_key(value: &str) -> String {
    value
        .nfd()
        .filter(|character| !('\u{300}'..='\u{36f}').contains(character))
        .flat_map(char::to_lowercase)
        .collect()
}

pub fn filter_guide_content(input: &Value) -> Value {
    let query = input
        .get("query")
        .and_then(Value::as_str)
        .unwrap_or_default()
        .trim();
    let needle = guide_search_key(query);
    let matches = |value: &str| needle.is_empty() || guide_search_key(value).contains(&needle);
    let terms = input
        .get("terms")
        .and_then(Value::as_array)
        .into_iter()
        .flatten()
        .filter_map(|term| {
            let title = term.get("t").and_then(Value::as_str).unwrap_or_default();
            let description = term.get("d").and_then(Value::as_str).unwrap_or_default();
            let formula = term.get("f").and_then(Value::as_str).unwrap_or_default();
            matches(&format!("{title} {description} {formula}"))
                .then(|| json!({"title":title,"description":description,"formula":formula}))
        })
        .collect::<Vec<_>>();
    let facts = input
        .get("facts")
        .and_then(Value::as_array)
        .into_iter()
        .flatten()
        .filter(|fact| matches(&js_string(fact)))
        .cloned()
        .collect::<Vec<_>>();
    let timeline = input
        .get("timeline")
        .and_then(Value::as_array)
        .into_iter()
        .flatten()
        .filter(|event| {
            let values = event.as_array();
            let year = values
                .and_then(|values| values.first())
                .map(js_string)
                .unwrap_or_default();
            let text = values
                .and_then(|values| values.get(1))
                .map(js_string)
                .unwrap_or_default();
            matches(&format!("{year} {text}"))
        })
        .cloned()
        .collect::<Vec<_>>();
    json!({"terms":terms,"facts":facts,"timeline":timeline})
}

fn render_profile_people_markup(input: &Value) -> String {
    let items = input
        .get("items")
        .and_then(Value::as_array)
        .cloned()
        .unwrap_or_default();
    if items.is_empty() {
        return format!(
            "<p class=\"aempty\">{}</p>",
            escape_html(&field_text(input, "emptyText"))
        );
    }
    let mut html = String::new();
    for item in items {
        let id = escape_html(&field_text(&item, "id"));
        let name = escape_html(&field_text(&item, "name"));
        let wk = escape_html(&field_text(&item, "wk"));
        let action = field_text(&item, "action");
        html.push_str(&format!(
            "<div class=\"pf\">{}<div class=\"pn\"><b><button class=\"plk\" data-player=\"{id}\">{name}</button> {}</b><small>⚡ {wk} esta semana</small></div>",
            item.get("avatarHtml")
                .and_then(Value::as_str)
                .unwrap_or_default(),
            item.get("flagHtml")
                .and_then(Value::as_str)
                .unwrap_or_default()
        ));
        if action.is_empty() {
            html.push_str("<span class=\"mu\">✓ Amigos</span>");
        } else if action == "add" {
            html.push_str(&format!(
                "<button class=\"pbtn sm\" data-add=\"{id}\">Agregar amigo</button>"
            ));
        } else {
            let label = if action == "unf" {
                "Quitar"
            } else {
                "Desbloquear"
            };
            let attr = if action == "unf" {
                "data-unf"
            } else {
                "data-unb"
            };
            html.push_str(&format!(
                "<button class=\"pbtn sm\" {attr}=\"{id}\">{label}</button>"
            ));
        }
        html.push_str("</div>");
    }
    html
}

pub fn render_profile_people(input: &Value) -> Value {
    json!(render_profile_people_markup(input))
}

const PROFILE_EDITOR_BG: &[&str] = &[
    "#1cb0f6", "#58cc02", "#ce82ff", "#ff9600", "#ff4b4b", "#2b70c9",
];
const PROFILE_EDITOR_SKIN: &[&str] = &["#fcd5b0", "#f0b98a", "#c68642", "#8d5524"];
const PROFILE_EDITOR_HAIR: &[&str] = &["#3a2a20", "#12100e", "#b5651d", "#e8c872", "#d6d6d6"];
const PROFILE_EDITOR_SHIRT: &[&str] = &[
    "#f2c63c", "#58cc02", "#ff4b4b", "#ce82ff", "#1cb0f6", "#e5e5e5",
];
const PROFILE_EDITOR_STYLE: &[&str] = &["Rizado", "Corto", "Largo"];
const PROFILE_EDITOR_GLASS: &[&str] = &["Sin lentes", "De sol", "Redondos"];

fn profile_editor_options(input: &Value, key: &str) -> Vec<(String, String, bool)> {
    let colors = match key {
        "bg" => Some(PROFILE_EDITOR_BG),
        "skin" => Some(PROFILE_EDITOR_SKIN),
        "hair" => Some(PROFILE_EDITOR_HAIR),
        "shirt" => Some(PROFILE_EDITOR_SHIRT),
        _ => None,
    };
    if let Some(colors) = colors {
        let selected = field_text(input, key);
        return colors
            .iter()
            .map(|value| ((*value).to_owned(), String::new(), selected == *value))
            .collect();
    }

    let labels = match key {
        "style" => Some(PROFILE_EDITOR_STYLE),
        "glass" => Some(PROFILE_EDITOR_GLASS),
        _ => None,
    };
    labels
        .unwrap_or_default()
        .iter()
        .enumerate()
        .map(|(index, label)| {
            (
                index.to_string(),
                (*label).to_owned(),
                input.get(key).and_then(Value::as_u64) == Some(index as u64),
            )
        })
        .collect()
}

pub fn render_profile_editor(input: &Value) -> Value {
    let mut html = format!(
        "<div class=\"pm\" role=\"dialog\" aria-modal=\"true\" aria-label=\"Editar perfil\"><div class=\"pmc\"><h2>Editar perfil</h2><div class=\"pprev\" style=\"background:{}\">{} </div><label>Nombre<input class=\"inp\" id=\"pn\" maxlength=\"20\" value=\"{}\"></label><label>Usuario<input class=\"inp\" id=\"pu\" maxlength=\"20\" value=\"{}\"></label><label>País (para el ranking nacional)<select class=\"inp\" id=\"pc\">",
        escape_html(&field_text(input, "bg")),
        input.get("avatarHtml")
            .and_then(Value::as_str)
            .unwrap_or_default(),
        escape_html(&field_text(input, "name")),
        escape_html(&field_text(input, "user"))
    );
    if let Some(countries) = input.get("countries").and_then(Value::as_array) {
        for country in countries {
            let code = escape_html(&field_text(country, "code"));
            let selected = if country.get("selected").is_some_and(truthy) {
                " selected"
            } else {
                ""
            };
            html.push_str(&format!(
                "<option value=\"{code}\"{selected}>{} {}</option>",
                country
                    .get("flagHtml")
                    .and_then(Value::as_str)
                    .unwrap_or_default(),
                escape_html(&field_text(country, "name"))
            ));
        }
    }
    html.push_str("</select></label>");
    for (key, title) in [
        ("bg", "Fondo"),
        ("skin", "Piel"),
        ("hair", "Pelo"),
        ("style", "Peinado"),
        ("glass", "Lentes"),
        ("shirt", "Camiseta"),
    ] {
        html.push_str(&format!("<div class=\"pg\"><span>{title}</span>"));
        for (raw_value, label, selected) in profile_editor_options(input, key) {
            let value = escape_html(&raw_value);
            let class = if selected { " sel" } else { "" };
            if key == "style" || key == "glass" {
                html.push_str(&format!(
                    "<button class=\"cat{class}\" data-o=\"{key}\" data-v=\"{value}\">{}</button>",
                    escape_html(&label)
                ));
            } else {
                html.push_str(&format!(
                        "<button class=\"sw{class}\" data-o=\"{key}\" data-v=\"{value}\" style=\"background:{value}\" aria-label=\"{key} {value}\"></button>"
                    ));
            }
        }
        html.push_str("</div>");
    }
    html.push_str("<div class=\"prow\"><button class=\"pbtn\" data-act=\"cancel\">Cancelar</button><button class=\"big\" data-act=\"save\">Guardar</button></div></div></div>");
    json!(html)
}

pub fn profile_defaults(input: &Value) -> Value {
    let mut profile = json!({
        "name":"Jugador","user":"jugador","country":"MX","bg":"#1cb0f6",
        "skin":"#fcd5b0","hair":"#3a2a20","style":0,"glass":1,
        "shirt":"#f2c63c","acc":0,"aura":""
    });
    if let (Some(defaults), Some(overrides)) = (profile.as_object_mut(), input.as_object()) {
        defaults.extend(overrides.clone());
    }
    profile
}

pub fn profile_avatar(input: &Value) -> Value {
    const ACCESSORIES: [&str; 7] = [
        "",
        r##"<path d="M40 30L44 14L52 24L60 10L68 24L76 14L80 30Z" fill="#ffc800" stroke="#a8740f" stroke-width="2" stroke-linejoin="round"/>"##,
        r##"<path d="M36 42Q38 18 60 18Q82 18 84 42Z" fill="#ff4b4b"/><path d="M34 42H102" stroke="#c93030" stroke-width="6" stroke-linecap="round"/>"##,
        r##"<path d="M33 46Q33 14 60 14Q87 14 87 46Z" fill="#c9ced6" stroke="#555c66" stroke-width="3"/><rect x="56" y="14" width="8" height="30" fill="#8a929e"/>"##,
        r##"<path d="M36 38L33 12L52 26ZM84 38L87 12L68 26Z" fill="#ff9ae8" stroke="#10222b" stroke-width="2" stroke-linejoin="round"/>"##,
        r##"<ellipse cx="60" cy="12" rx="22" ry="6" fill="none" stroke="#ffe27a" stroke-width="4"/>"##,
        r##"<rect x="35" y="36" width="50" height="8" rx="3" fill="#1cb0f6"/><path d="M85 40l13 7M85 40l12-8" stroke="#1cb0f6" stroke-width="4" stroke-linecap="round"/>"##,
    ];
    const HAIR_BACK: [&str; 3] = [
        r#"<g fill="{hair}"><circle cx="36" cy="42" r="16"/><circle cx="60" cy="28" r="20"/><circle cx="84" cy="42" r="16"/><circle cx="44" cy="30" r="14"/><circle cx="76" cy="30" r="14"/></g>"#,
        "",
        r#"<rect x="31" y="24" width="58" height="72" rx="26" fill="{hair}"/>"#,
    ];
    const GLASSES: [&str; 3] = [
        r##"<circle cx="50" cy="56" r="2.6" fill="#10222b"/><circle cx="70" cy="56" r="2.6" fill="#10222b"/>"##,
        r##"<rect x="37" y="49" width="21" height="13" rx="5" fill="#10222b"/><rect x="62" y="49" width="21" height="13" rx="5" fill="#10222b"/><path d="M58 53h4" stroke="#10222b" stroke-width="2.5"/>"##,
        r##"<g fill="none" stroke="#10222b" stroke-width="2.4"><circle cx="49" cy="56" r="8"/><circle cx="71" cy="56" r="8"/><path d="M57 56h6"/></g><circle cx="49" cy="56" r="2.4" fill="#10222b"/><circle cx="71" cy="56" r="2.4" fill="#10222b"/>"##,
    ];
    let hair = escape_html(&field_text(input, "hair"));
    let style = input.get("style").and_then(Value::as_u64).unwrap_or(0) as usize;
    let glass = input.get("glass").and_then(Value::as_u64).unwrap_or(0) as usize;
    let accessory = input
        .get("acc")
        .and_then(Value::as_i64)
        .map(|value| value as i32 as usize)
        .and_then(|index| ACCESSORIES.get(index))
        .copied()
        .unwrap_or_default();
    let aura = input.get("aura").filter(|value| truthy(value));
    let aura = aura
        .map(|value| {
            let color = escape_html(&js_string(value));
            let id = escape_html(&field_text(input, "id"));
            format!("<defs><radialGradient id=\"{id}\"><stop offset=\".4\" stop-color=\"{color}\" stop-opacity=\".85\"/><stop offset=\"1\" stop-color=\"{color}\" stop-opacity=\"0\"/></radialGradient></defs><circle cx=\"60\" cy=\"62\" r=\"60\" fill=\"url(#{id})\"/>")
        })
        .unwrap_or_default();
    let front = if style == 0 {
        format!(
            r#"<path d="M36 48Q36 24 60 24Q84 24 84 48Q72 36 60 38Q48 36 36 48Z" fill="{hair}"/>"#
        )
    } else {
        format!(r#"<path d="M35 50Q34 24 60 24Q86 24 85 50Q70 38 35 50Z" fill="{hair}"/>"#)
    };
    let name = escape_html(&field_text(input, "name"));
    let skin = escape_html(&field_text(input, "skin"));
    let shirt = escape_html(&field_text(input, "shirt"));
    let size = input
        .get("size")
        .filter(|value| !value.is_null())
        .map(js_string)
        .unwrap_or_else(|| "120".to_owned());
    let size = escape_html(&size);
    let back = HAIR_BACK
        .get(style)
        .copied()
        .unwrap_or_default()
        .replace("{hair}", &hair);
    let glasses = GLASSES.get(glass).copied().unwrap_or_default();
    json!(format!(
        r##"<svg viewBox="0 0 120 120" width="{size}" height="{size}" role="img" aria-label="Avatar de {name}">{aura}{back}<rect x="51" y="76" width="18" height="16" fill="{skin}"/><path d="M18 120Q20 88 60 84Q100 88 102 120Z" fill="{shirt}"/><ellipse cx="60" cy="56" rx="24" ry="28" fill="{skin}"/>{front}{glasses}{accessory}<path d="M53 71Q60 77 67 71" fill="none" stroke="#10222b" stroke-width="2.6" stroke-linecap="round"/></svg>"##
    ))
}

pub fn profile_avatar_payload(input: &Value) -> Value {
    let mut payload = serde_json::Map::new();
    for key in ["bg", "skin", "hair", "shirt", "style", "glass"] {
        if let Some(value) = input.get(key) {
            payload.insert(key.to_owned(), value.clone());
        }
    }
    payload.insert(
        "acc".to_owned(),
        input
            .get("acc")
            .filter(|value| truthy(value))
            .cloned()
            .unwrap_or_else(|| json!(0)),
    );
    payload.insert(
        "aura".to_owned(),
        input
            .get("aura")
            .filter(|value| truthy(value))
            .cloned()
            .unwrap_or_else(|| json!("")),
    );
    Value::Object(payload)
}

fn truncate_utf16(value: &str, max_units: usize) -> String {
    let units = value.encode_utf16().take(max_units).collect::<Vec<_>>();
    String::from_utf16_lossy(&units)
}

pub fn normalize_profile_save(input: &Value) -> Value {
    let draft = input.get("draft").unwrap_or(&Value::Null);
    let defaults = profile_defaults(&Value::Null);
    let mut profile = draft.as_object().cloned().unwrap_or_default();
    let mut name = draft
        .get("name")
        .map(js_string)
        .unwrap_or_default()
        .trim_matches(|character: char| character.is_whitespace() || character == '\u{feff}')
        .to_owned();
    name = truncate_utf16(&name, 20);
    if name.is_empty() {
        name = field_text(&defaults, "name");
    }
    let username = draft
        .get("user")
        .map(js_string)
        .unwrap_or_default()
        .to_lowercase()
        .chars()
        .filter(|character| {
            character.is_ascii_lowercase() || character.is_ascii_digit() || *character == '_'
        })
        .take(20)
        .collect::<String>();
    let username = if username.is_empty() {
        field_text(&defaults, "user")
    } else {
        username
    };
    profile.insert("name".to_owned(), json!(name));
    profile.insert("user".to_owned(), json!(username));
    let avatar = profile_avatar_payload(draft);
    let mut body = json!({"displayName":name,"avatar":avatar});
    if let Some(country) = draft.get("country") {
        body["country"] = country.clone();
    }
    if username
        != input
            .get("currentUsername")
            .map(js_string)
            .unwrap_or_default()
    {
        body["username"] = json!(username);
    }
    json!({"profile":profile,"body":body})
}

fn format_profile_count(value: Option<&Value>) -> String {
    let number = number(value).floor();
    if number.is_nan() {
        return "NaN".to_owned();
    }
    if number.is_infinite() {
        return if number.is_sign_negative() {
            "-∞".to_owned()
        } else {
            "∞".to_owned()
        };
    }
    let digits = format!("{:.0}", number.abs());
    let mut grouped = String::with_capacity(digits.len() + digits.len() / 3);
    for (index, digit) in digits.chars().rev().enumerate() {
        if index > 0 && index % 3 == 0 {
            grouped.push(',');
        }
        grouped.push(digit);
    }
    let grouped = grouped.chars().rev().collect::<String>();
    if number.is_sign_negative() {
        format!("-{grouped}")
    } else {
        grouped
    }
}

pub fn profile_statistics(input: &Value) -> Value {
    let state = input.get("state").unwrap_or(&Value::Null);
    let achievement_stats = achievement_stats(&json!({"state":state}));
    let done = js_object_key_count(state.get("ach"));
    let total = input
        .get("achievementTotal")
        .cloned()
        .unwrap_or_else(|| json!(0));
    let lessons = state_counter(state, "les");
    let league_value = format!(
        "{} {}",
        field_text(input, "leagueName"),
        field_text(input, "leagueDivision")
    );
    json!([
        {"icon":"🔥","value":format_profile_count(state.get("s")),"label":"días de racha"},
        {"icon":"⚡","value":format_profile_count(state.get("xp")),"label":"EXP totales"},
        {"iconHtml":input.get("leagueBadgeHtml").cloned().unwrap_or_else(|| json!("")),"value":league_value,"label":"liga actual"},
        {"icon":"🥇","value":format_profile_count(achievement_stats.get("top3")),"label":"veces en el top 3"},
        {"icon":"🏆","value":format_profile_count(achievement_stats.get("bs")),"label":"mejor racha"},
        {"icon":"📚","value":format_profile_count(Some(&lessons)),"label":"lecciones"},
        {"icon":"🎖️","value":format!("{done} / {}", js_string(&total)),"label":"logros"},
        {"icon":"💎","value":format_profile_count(state.get("g")),"label":"gemas"}
    ])
}

pub fn render_profile(input: &Value) -> Value {
    let mut html = format!(
        "<div class=\"pban\" style=\"background:{}\">{}<button class=\"pedit\" data-act=\"edit\" aria-label=\"Editar perfil\">✏️</button></div><div class=\"pid\"><div class=\"prow2\"><h1>{}</h1><span class=\"fgbig\" title=\"{}\">{}</span></div><p class=\"mu\">{}</p><p>Se unió en {}</p><div class=\"prow2\"><span class=\"plinks\"><button data-tab=\"fr\">{} amigos</button>",
        escape_html(&field_text(input, "bg")),
        input.get("avatarHtml")
            .and_then(Value::as_str)
            .unwrap_or_default(),
        escape_html(&field_text(input, "name")),
        escape_html(&field_text(input, "countryName")),
        input.get("countryFlagHtml")
            .and_then(Value::as_str)
            .unwrap_or_default(),
        escape_html(&field_text(input, "user")),
        escape_html(&field_text(input, "joined")),
        escape_html(&field_text(input, "friendsCount"))
    );
    if let Some(clan) = input.get("clan").filter(|clan| !clan.is_null()) {
        html.push_str(&format!(
            "<button class=\"clchip\" data-clan=\"{}\">{} {}</button>",
            escape_html(&field_text(clan, "id")),
            escape_html(&field_text(clan, "emoji")),
            escape_html(&field_text(clan, "name"))
        ));
    } else {
        html.push_str("<button data-view=\"clans\">Sin clan · unirme</button>");
    }
    html.push_str(&format!(
        "</span><span class=\"pcourse\" title=\"{}\">{}<small>{}</small></span></div></div><hr class=\"phr\"><h2 class=\"ps\">Estadísticas</h2><div class=\"pgrid\">",
        escape_html(&field_text(input, "courseName")),
        input.get("courseBadgeHtml")
            .and_then(Value::as_str)
            .unwrap_or_default(),
        escape_html(&field_text(input, "courseName"))
    ));
    if let Some(cards) = input.get("stats").and_then(Value::as_array) {
        for card in cards {
            html.push_str(&format!(
                "<div class=\"pst\"><span class=\"pi\">{}</span><div><b>{}</b><small>{}</small></div></div>",
                card.get("iconHtml")
                    .and_then(Value::as_str)
                    .unwrap_or_else(|| card.get("icon").and_then(Value::as_str).unwrap_or_default()),
                escape_html(&field_text(card, "value")),
                escape_html(&field_text(card, "label"))
            ));
        }
    }
    html.push_str("</div><h2 class=\"ps\">Programas educativos</h2><div class=\"crs-list\">");
    if let Some(courses) = input.get("courses").and_then(Value::as_array) {
        for course in courses {
            html.push_str(&format!(
                "<div class=\"crow\"><span class=\"cb\">{}</span><div class=\"cm\"><b>{}</b><small>Nivel {} · {} de score</small><div class=\"bar\"><i style=\"width:{}%\"></i></div><small>{} / {} para el nivel {}</small></div><span class=\"lvl\" title=\"Nivel\">{}</span></div>",
                course.get("badgeHtml")
                    .and_then(Value::as_str)
                    .unwrap_or_else(|| course.get("badge").and_then(Value::as_str).unwrap_or_default()),
                escape_html(&field_text(course, "name")),
                escape_html(&field_text(course, "level")),
                escape_html(&field_text(course, "score")),
                escape_html(&field_text(course, "percent")),
                escape_html(&field_text(course, "into")),
                escape_html(&field_text(course, "need")),
                escape_html(&field_text(course, "nextLevel")),
                escape_html(&field_text(course, "level"))
            ));
        }
    }
    html.push_str("</div><p class=\"mu note\">Cada lección da 10 de score. El nivel 2 cuesta 50; el 3, 60; el 4, 70… (+10 por nivel).</p><h2 class=\"ps\">EXP ganado</h2>");
    html.push_str(
        input
            .get("xpHtml")
            .and_then(Value::as_str)
            .unwrap_or_default(),
    );
    html.push_str("<div class=\"phd\"><h2 class=\"ps\">Logros recientes</h2><button class=\"plink\" data-view=\"achievements\">VER TODOS</button></div><div class=\"alist\">");
    if let Some(achievements) = input.get("recent").and_then(Value::as_array) {
        if achievements.is_empty() {
            html.push_str("<p class=\"aempty\">Aún no tienes logros. ¡Completa una lección!</p>");
        }
        for achievement in achievements {
            html.push_str(&format!(
                "<article class=\"ach on\" style=\"--dc:{}\"><div class=\"fc\">{}</div><div class=\"am\"><h3>{}</h3><p>{}</p></div><div class=\"ar\"><b>✓ 💎 {}</b></div></article>",
                escape_html(&field_text(achievement, "color")),
                achievement.get("faceHtml")
                    .and_then(Value::as_str)
                    .unwrap_or_default(),
                escape_html(&field_text(achievement, "name")),
                escape_html(&field_text(achievement, "description")),
                escape_html(&field_text(achievement, "gems"))
            ));
        }
    }
    html.push_str(&format!(
        "</div><div class=\"ptabs\" id=\"ptabs\"><button class=\"{}\" data-tab=\"fr\">AMIGOS · {}</button><button class=\"{}\" data-tab=\"bl\">BLOQUEADOS · {}</button></div><div class=\"plist\">",
        if field_text(input, "tab") == "fr" { "sel" } else { "" },
        escape_html(&field_text(input, "friendsCount")),
        if field_text(input, "tab") == "bl" { "sel" } else { "" },
        escape_html(&field_text(input, "blockedCount"))
    ));
    html.push_str(&render_profile_people_markup(&json!({
        "items":input.get("people").cloned().unwrap_or_else(|| json!([])),
        "emptyText":input.get("peopleEmpty").cloned().unwrap_or_else(|| json!(""))
    })));
    html.push_str(&format!(
        "</div><h2 class=\"ps\">Agregar amigos</h2><input class=\"inp wide\" id=\"fq\" placeholder=\"Busca por nombre o usuario…\" value=\"{}\" autocomplete=\"off\" aria-label=\"Buscar amigos\"><div class=\"plist solo\" id=\"fres\"></div><h2 class=\"ps\">Sugerencias de amigos</h2><div class=\"plist solo\">",
        escape_html(&field_text(input, "query"))
    ));
    html.push_str(&render_profile_people_markup(&json!({
        "items":input.get("suggestions").cloned().unwrap_or_else(|| json!([])),
        "emptyText":input.get("suggestionsEmpty").cloned().unwrap_or_else(|| json!(""))
    })));
    html.push_str("</div>");
    html.push_str(
        input
            .get("editorHtml")
            .and_then(Value::as_str)
            .unwrap_or_default(),
    );
    json!(html)
}

fn render_shop_item(item: &Value) -> String {
    let mut html = format!(
        "<div class=\"ic\" style=\"--rc:{}\"><span class=\"rl\">{}</span><div class=\"ip\">{}</div><b>{}</b><small>{}</small>",
        escape_html(&field_text(item, "rarityColor")),
        escape_html(&field_text(item, "rarityName")),
        item.get("avatarHtml")
            .and_then(Value::as_str)
            .unwrap_or_default(),
        escape_html(&field_text(item, "name")),
        escape_html(&field_text(item, "type"))
    );
    let id = escape_html(&field_text(item, "id"));
    let button = match field_text(item, "state").as_str() {
        "equipped" => "<button class=\"sbtn\" disabled>EQUIPADO</button>".to_owned(),
        "owned" => format!("<button class=\"sbtn on\" data-eq=\"{id}\">EQUIPAR</button>"),
        "pass" => "<button class=\"sbtn\" disabled>PASE DE BATALLA</button>".to_owned(),
        _ => format!(
            "<button class=\"sbtn buy\" data-buy=\"{id}\"{}><span class=\"gm\">💎 {}</span></button>",
            if item.get("disabled").is_some_and(truthy) {
                " disabled"
            } else {
                ""
            },
            escape_html(&field_text(item, "price"))
        ),
    };
    html.push_str(&button);
    html.push_str("</div>");
    html
}

fn render_shop_store(input: &Value) -> String {
    let mut html = format!(
        "<div class=\"promo\"><span class=\"tag\">PASE</span><h2>Pase de batalla de {}</h2><p>Sube de nivel con tu EXP y gana skins, gemas y potenciadores.</p><button class=\"big wht\" data-tab=\"p\">VER PASE</button></div>",
        escape_html(&field_text(input, "month"))
    );
    for (title, rows) in [
        ("Vidas", input.get("lifeRows")),
        ("Potenciadores", input.get("boostRows")),
    ] {
        html.push_str(&format!("<h2 class=\"ps\">{title}</h2><div class=\"sl\">"));
        if let Some(rows) = rows.and_then(Value::as_array) {
            for row in rows {
                html.push_str(&format!(
                    "<div class=\"srow\"><div class=\"sic\">{}</div><div class=\"sbd\"><h3>{}</h3><p>{}</p>{}</div>",
                    escape_html(&field_text(row, "icon")),
                    escape_html(&field_text(row, "title")),
                    escape_html(&field_text(row, "text")),
                    if field_text(row, "extra").is_empty() {
                        String::new()
                    } else {
                        format!(
                            "<b class=\"ok\"{}>{}</b>",
                            if row.get("clock").is_some_and(truthy) {
                                " id=\"mtime\""
                            } else {
                                ""
                            },
                            escape_html(&field_text(row, "extra"))
                        )
                    }
                ));
                let disabled = if row.get("disabled").is_some_and(truthy) {
                    " disabled"
                } else {
                    ""
                };
                let action = field_text(row, "action");
                if action == "pass-tab" {
                    if row.get("active").is_some_and(truthy) {
                        html.push_str("<button class=\"sbtn\" disabled>ACTIVO</button>");
                    } else {
                        html.push_str(&format!(
                            "<button class=\"sbtn pk\" data-tab=\"p\"{disabled}>PRUÉBALO</button>"
                        ));
                    }
                } else {
                    let button_class = field_text(row, "buttonClass");
                    let button_class = if button_class.is_empty() {
                        "sbtn buy".to_owned()
                    } else {
                        button_class
                    };
                    let text = if field_text(row, "price").is_empty() {
                        escape_html(&field_text(row, "buttonText"))
                    } else {
                        format!(
                            "{} <span class=\"gm\">💎 {}</span>",
                            escape_html(&field_text(row, "buttonText")),
                            escape_html(&field_text(row, "price"))
                        )
                    };
                    html.push_str(&format!(
                        "<button class=\"{}\" data-act=\"{}\"{disabled}>{text}</button>",
                        escape_html(&button_class),
                        escape_html(&action)
                    ));
                }
                html.push_str("</div>");
            }
        }
        html.push_str("</div>");
    }
    html
}

fn render_shop_skins(input: &Value) -> String {
    let mut html = format!(
        "<div class=\"stage\"><div class=\"sav\" style=\"background:{}\">{}</div><div><h2>Tu look</h2><p class=\"mu\">Compra atuendos, accesorios y auras. Se equipan al instante en tu perfil.</p><button class=\"pbtn sm\" data-act=\"reset\">QUITAR ACCESORIO Y AURA</button></div></div><h2 class=\"ps\">Destacado</h2><div class=\"igrid one\">",
        escape_html(&field_text(input, "background")),
        input.get("avatarHtml")
            .and_then(Value::as_str)
            .unwrap_or_default()
    );
    if let Some(featured) = input.get("featured") {
        html.push_str(&render_shop_item(featured));
    }
    html.push_str(&format!(
        "</div><div class=\"phd\"><h2 class=\"ps\">Tienda diaria</h2><span class=\"tleft\">⏱ {} {}</span></div><div class=\"igrid\">",
        escape_html(&field_text(input, "hours")),
        if field_text(input, "hours") == "1" {
            "HORA"
        } else {
            "HORAS"
        }
    ));
    if let Some(daily) = input.get("daily").and_then(Value::as_array) {
        for item in daily {
            html.push_str(&render_shop_item(item));
        }
    }
    let owned_count = escape_html(&field_text(input, "ownedCount"));
    let total_count = escape_html(&field_text(input, "totalCount"));
    html.push_str(&format!(
        "</div><h2 class=\"ps\">Mi casillero <small class=\"mu\">{owned_count}/{total_count}</small></h2>"
    ));
    if let Some(owned) = input.get("owned").and_then(Value::as_array) {
        if owned.is_empty() {
            html.push_str("<p class=\"aempty\">Aún no tienes skins.</p>");
        } else {
            html.push_str("<div class=\"igrid\">");
            for item in owned {
                html.push_str(&render_shop_item(item));
            }
            html.push_str("</div>");
        }
    }
    html
}

fn render_shop_pass(input: &Value) -> String {
    let level = escape_html(&field_text(input, "level"));
    let mut html = format!(
        "<div class=\"bph\"><div><span class=\"tag\">TEMPORADA · {}</span><h2>Nivel {} <small>/ {}</small></h2><div class=\"bar\"><i style=\"width:{}%\"></i></div><p class=\"mu\">{}</p></div>",
        escape_html(&field_text(input, "season")),
        level,
        escape_html(&field_text(input, "levelCount")),
        escape_html(&field_text(input, "percent")),
        escape_html(&field_text(input, "summary"))
    );
    if input.get("premium").is_some_and(truthy) {
        html.push_str("<span class=\"tag ok2\">ÉLITE ACTIVO</span>");
    } else {
        let disabled = if input.get("canBuy").is_some_and(truthy) {
            ""
        } else {
            " disabled"
        };
        html.push_str(&format!(
            "<button class=\"big pkb\" data-act=\"passbuy\"{disabled}>Pase Élite · <span class=\"gm\">💎 {}</span></button>",
            escape_html(&field_text(input, "price"))
        ));
    }
    html.push_str("</div><div class=\"ben\"><h3>Beneficios del Pase Élite</h3><ul><li>💜 Vidas ilimitadas toda la temporada</li><li>🎨 6 skins exclusivas (atuendos, auras y accesorios) que no se venden</li><li>🧪 Multiplicadores de EXP y 🧊 protectores extra</li><li>💎 Más gemas en cada nivel</li></ul></div><div class=\"bpt\"><div class=\"bpr hd\"><b></b><span>GRATIS</span><span>ÉLITE</span></div>");
    if let Some(rows) = input.get("rows").and_then(Value::as_array) {
        for row in rows {
            html.push_str(&format!(
                "<div class=\"bpr{}\"><b class=\"bpn\">{}</b>",
                if row.get("active").is_some_and(truthy) {
                    " on"
                } else {
                    ""
                },
                escape_html(&field_text(row, "level"))
            ));
            if let Some(cells) = row.get("cells").and_then(Value::as_array) {
                for cell in cells {
                    let disabled = if cell.get("disabled").is_some_and(truthy) {
                        " disabled"
                    } else {
                        ""
                    };
                    let claim = if cell.get("claim").is_some_and(truthy) {
                        format!(
                            " data-claim=\"{}\"",
                            escape_html(&field_text(cell, "claimKey"))
                        )
                    } else {
                        String::new()
                    };
                    let cell_class = format!(
                        "{}{}",
                        if cell.get("premium").is_some_and(truthy) {
                            "prem "
                        } else {
                            ""
                        },
                        escape_html(&field_text(cell, "state"))
                    );
                    html.push_str(&format!(
                        "<button class=\"bpc {cell_class}\"{claim}{disabled}><span class=\"bi\">{}</span><small>{}</small><em>{}</em></button>",
                        cell.get("iconHtml")
                            .and_then(Value::as_str)
                            .unwrap_or_else(|| cell.get("icon").and_then(Value::as_str).unwrap_or_default()),
                        escape_html(&field_text(cell, "text")),
                        escape_html(&field_text(cell, "mark"))
                    ));
                }
            }
            html.push_str("</div>");
        }
    }
    html.push_str("</div></div>");
    html
}

pub fn render_shop(input: &Value) -> Value {
    let tab = field_text(input, "tab");
    let mut html = String::from("<h1 class=\"ph\">Tienda</h1><div class=\"stabs\">");
    for (key, title) in [("t", "TIENDA"), ("s", "SKINS"), ("p", "PASE DE BATALLA")] {
        html.push_str(&format!(
            "<button class=\"{}\" data-tab=\"{key}\">{title}</button>",
            if tab == key { "sel" } else { "" }
        ));
    }
    html.push_str("</div>");
    match tab.as_str() {
        "s" if input.get("guest").is_some_and(truthy) => html.push_str(
            input
                .get("gateHtml")
                .and_then(Value::as_str)
                .unwrap_or_default(),
        ),
        "s" => html.push_str(&render_shop_skins(
            input.get("skins").unwrap_or(&Value::Null),
        )),
        "p" => html.push_str(&render_shop_pass(input.get("pass").unwrap_or(&Value::Null))),
        _ => html.push_str(&render_shop_store(
            input.get("store").unwrap_or(&Value::Null),
        )),
    }
    json!(html)
}

pub fn render_leagues(input: &Value) -> Value {
    let mut html = format!(
        "<h1 class=\"ph\">Ligas</h1><div class=\"lead\"><div class=\"lb bd\">{}</div><div style=\"flex:1\"><h2>Liga {} · División {}</h2><p>El ciclo de {} días termina en <b>{}</b>. Compites con personas reales: al final, los <b>{} primeros</b> ascienden, el resto se mantiene y los últimos {} descienden.</p><div class=\"bar\"><i style=\"width:{}%\"></i></div><div class=\"divs\">",
        input.get("badgeHtml").and_then(Value::as_str).unwrap_or_default(),
        escape_html(&field_text(input, "league")),
        escape_html(&field_text(input, "division")),
        escape_html(&field_text(input, "days")),
        escape_html(&field_text(input, "timeLeft")),
        escape_html(&field_text(input, "promote")),
        escape_html(&field_text(input, "demote")),
        escape_html(&field_text(input, "cyclePercent"))
    );
    if let Some(divisions) = input.get("divisions").and_then(Value::as_array) {
        for division in divisions {
            let selected = division.get("selected").is_some_and(truthy);
            html.push_str(&format!(
                "<span class=\"dv{}\">{}</span>",
                if selected { " on" } else { "" },
                escape_html(&field_text(division, "name"))
            ));
        }
    }
    html.push_str("</div></div></div><div class=\"stairs\">");
    if let Some(steps) = input.get("steps").and_then(Value::as_array) {
        for step in steps {
            let me = step.get("me").is_some_and(truthy);
            let locked = step.get("locked").is_some_and(truthy);
            html.push_str(&format!(
                "<div class=\"step{}{}\" style=\"--n:{}\"><div class=\"you\">{}</div><div class=\"bd\">{}</div><h3>{}</h3><small>{}</small><div class=\"ped\"></div></div>",
                if locked { " locked" } else { "" },
                if me { " me" } else { "" },
                escape_html(&field_text(step, "index")),
                if me { "TÚ ESTÁS AQUÍ" } else { "&nbsp;" },
                step.get("badgeHtml").and_then(Value::as_str).unwrap_or_default(),
                escape_html(&field_text(step, "name")),
                if me {
                    format!("DIV. {}", escape_html(&field_text(step, "division")))
                } else {
                    "&nbsp;".to_owned()
                }
            ));
        }
    }
    html.push_str("<div class=\"seg tabs3\" role=\"tablist\" aria-label=\"Clasificación\">");
    if let Some(tabs) = input.get("tabs").and_then(Value::as_array) {
        for tab in tabs {
            let key = escape_html(&field_text(tab, "key"));
            let selected = tab.get("selected").is_some_and(truthy);
            html.push_str(&format!(
                "<button role=\"tab\" aria-selected=\"{selected}\" class=\"{}\" data-tab=\"{key}\">{}</button>",
                if selected { "sel" } else { "" },
                tab.get("labelHtml").and_then(Value::as_str).unwrap_or_default()
            ));
        }
    }
    html.push_str("</div><div id=\"rk-area\"></div>");
    json!(html)
}

pub fn render_league_group(input: &Value) -> Value {
    let rows = input
        .get("rows")
        .and_then(Value::as_array)
        .cloned()
        .unwrap_or_default();
    let count = rows.len();
    let promote = number(input.get("promote")).max(0.0) as usize;
    let demote = number(input.get("demote")).max(0.0) as usize;
    let mut html = format!(
        "<div class=\"sec\">CICLO DE {} DÍAS · TERMINA EN {}</div><div class=\"rks\">",
        escape_html(&field_text(input, "days")),
        escape_html(&field_text(input, "timeLeft").to_uppercase())
    );
    for (index, row) in rows.iter().enumerate() {
        if promote > 0 && index == promote {
            html.push_str("<div class=\"zone up\">▲ ZONA DE ASCENSO ▲</div>");
        }
        if demote > 0 && demote < count && index == count - demote {
            html.push_str("<div class=\"zone down\">▼ ZONA DE DESCENSO ▼</div>");
        }
        let me = row.get("me").is_some_and(truthy);
        let display_name = if me {
            "Tú".to_owned()
        } else {
            field_text(row, "name")
        };
        let rank_class = if index < promote {
            "up"
        } else if demote > 0 && index >= count.saturating_sub(demote) {
            "down"
        } else {
            ""
        };
        html.push_str(&format!(
            "<button class=\"rk rkb{}\" data-player=\"{}\"><span class=\"n {}\">{}</span>{}<span class=\"nm\">{}</span><b>⚡ {}</b></button>",
            if me { " me" } else { "" },
            escape_html(&field_text(row, "id")),
            rank_class,
            index + 1,
            row.get("avatarHtml").and_then(Value::as_str).unwrap_or_default(),
            escape_html(&display_name),
            escape_html(&field_text(row, "xp"))
        ));
    }
    html.push_str("</div>");
    if count < 5 {
        html.push_str("<p class=\"mu note\">Tu grupo se va llenando con personas reales que empiezan en tu liga. Mientras tanto, los ascensos y descensos se ajustan al tamaño del grupo.</p>");
    }
    json!(html)
}

fn render_rank_row(row: &Value) -> String {
    let display_name = if row.get("me").is_some_and(truthy) {
        "Tú".to_owned()
    } else {
        field_text(row, "name")
    };
    format!(
        "<button class=\"rk rkb{}\" data-player=\"{}\"><span class=\"n\">{}</span>{}<span class=\"nm\">{} {}</span><b>⚡ {}</b></button>",
        if row.get("me").is_some_and(truthy) {
            " me"
        } else {
            ""
        },
        escape_html(&field_text(row, "id")),
        escape_html(&field_text(row, "rankLabel")),
        row.get("avatarHtml").and_then(Value::as_str).unwrap_or_default(),
        escape_html(&display_name),
        row.get("flagHtml").and_then(Value::as_str).unwrap_or_default(),
        escape_html(&field_text(row, "value"))
    )
}



/// Prepara la vista de una clasificación mundial o por país. Rust decide si
/// el jugador debe aparecer fuera del corte y qué medalla corresponde a cada puesto.
pub fn league_board_model(input: &Value) -> Value {
    let board = input.get("board").unwrap_or(&Value::Null);
    let rows = board.get("rows").and_then(Value::as_array).cloned().unwrap_or_default();
    let me = board.get("me").unwrap_or(&Value::Null);
    let me_rank = field_number(me, "rank");
    let has_rank = me_rank > 0.0;
    let cut = has_rank && !rows.iter().any(|row| {
        row.get("p").and_then(|person| person.get("me")).is_some_and(truthy)
    });
    let prepared = rows.iter().map(|row| {
        let person = row.get("p").unwrap_or(&Value::Null);
        let rank = field_number(row, "rank");
        let medal = match rank as usize {
            1 => "🥇",
            2 => "🥈",
            3 => "🥉",
            _ => ""
        };
        json!({
            "id":person.get("id").cloned().unwrap_or(Value::Null),
            "name":person.get("name").cloned().unwrap_or(Value::Null),
            "me":person.get("me").is_some_and(truthy),
            "rank":rank,
            "medal":medal,
            "country":person.get("country").cloned().unwrap_or(Value::Null),
            "value":field_number(row,"val")
        })
    }).collect::<Vec<_>>();
    let cut_row = if cut {
        json!({
            "id":"me","name":"Tú","me":true,
            "rank":me_rank,"value":field_number(me,"xp")
        })
    } else {
        Value::Null
    };
    json!({
        "rows":prepared,
        "hasRank":has_rank,
        "meRank":me_rank,
        "capped":truthy(me.get("capped").unwrap_or(&Value::Null)),
        "cut":cut,
        "cutRow":cut_row,
        "error":truthy(board.get("error").unwrap_or(&Value::Null)),
        "hasMore":truthy(board.get("hasMore").unwrap_or(&Value::Null))
    })
}

#[cfg(test)]
mod league_board_model_tests {
    use super::league_board_model;
    use serde_json::json;

    #[test]
    fn assigns_medals_and_keeps_server_rank_values() {
        let model=league_board_model(&json!({
            "board":{"rows":[
                {"p":{"id":"a","name":"A","me":false,"country":"MX"},"rank":1,"val":900},
                {"p":{"id":"b","name":"B","me":false,"country":"ES"},"rank":2,"val":800},
                {"p":{"id":"c","name":"C","me":false,"country":"CO"},"rank":3,"val":700},
                {"p":{"id":"d","name":"D","me":true,"country":"MX"},"rank":4,"val":600}
            ],"me":{"rank":4,"xp":600,"capped":true},"error":false,"hasMore":true}
        }));
        assert_eq!(model["rows"][0]["medal"],"🥇");
        assert_eq!(model["rows"][1]["medal"],"🥈");
        assert_eq!(model["rows"][2]["medal"],"🥉");
        assert_eq!(model["rows"][3]["medal"],"");
        assert_eq!(model["rows"][3]["rank"],4.0);
        assert_eq!(model["hasRank"],true);
        assert_eq!(model["capped"],true);
        assert_eq!(model["cut"],false);
        assert_eq!(model["hasMore"],true);
    }

    #[test]
    fn appends_the_player_outside_the_page_cut_when_ranked_but_not_present() {
        let model=league_board_model(&json!({
            "board":{"rows":[
                {"p":{"id":"a","name":"A","me":false,"country":"MX"},"rank":1,"val":900}
            ],"me":{"rank":72,"xp":320,"capped":false},"error":false,"hasMore":true}
        }));
        assert_eq!(model["cut"],true);
        assert_eq!(model["cutRow"]["id"],"me");
        assert_eq!(model["cutRow"]["rank"],72.0);
        assert_eq!(model["cutRow"]["value"],320.0);
        assert_eq!(model["capped"],false);
    }

    #[test]
    fn does_not_append_an_unranked_player_or_duplicate_a_visible_player() {
        let unranked=league_board_model(&json!({
            "board":{"rows":[],"me":{"rank":0,"xp":0},"error":false,"hasMore":false}
        }));
        assert_eq!(unranked["cut"],false);
        assert_eq!(unranked["cutRow"],serde_json::Value::Null);
        let visible=league_board_model(&json!({
            "board":{"rows":[
                {"p":{"id":"me","name":"Yo","me":true},"rank":1,"val":300}
            ],"me":{"rank":1,"xp":300},"error":false,"hasMore":false}
        }));
        assert_eq!(visible["cut"],false);
    }
}


pub fn render_league_board(input: &Value) -> Value {
    let world = input.get("world").is_some_and(truthy);
    let mut html = String::from("<div class=\"lgsel\" role=\"group\" aria-label=\"Elegir liga\">");
    if let Some(leagues) = input.get("leagues").and_then(Value::as_array) {
        for league in leagues {
            let selected = league.get("selected").is_some_and(truthy);
            let index = escape_html(&field_text(league, "index"));
            html.push_str(&format!(
                "<button class=\"lgc{}\" data-li=\"{index}\" aria-pressed=\"{selected}\" title=\"Liga {}\">{}<small>{}</small></button>",
                if selected { " on" } else { "" },
                escape_html(&field_text(league, "name")),
                league.get("badgeHtml").and_then(Value::as_str).unwrap_or_default(),
                escape_html(&field_text(league, "name"))
            ));
        }
    }
    html.push_str("<div class=\"rkctl\">");
    if !world {
        html.push_str(&format!(
            "<label class=\"cpick\">País <select id=\"rk-c\" aria-label=\"País\">"
        ));
        if let Some(countries) = input.get("countries").and_then(Value::as_array) {
            for country in countries {
                let code = escape_html(&field_text(country, "code"));
                let selected = if country.get("selected").is_some_and(truthy) {
                    " selected"
                } else {
                    ""
                };
                html.push_str(&format!(
                    "<option value=\"{code}\"{selected}>{} {}</option>",
                    country
                        .get("flagHtml")
                        .and_then(Value::as_str)
                        .unwrap_or_default(),
                    escape_html(&field_text(country, "name"))
                ));
            }
        }
        html.push_str("</select></label>");
    }
    let metric = field_text(input, "metric");
    let rows = input
        .get("rows")
        .and_then(Value::as_array)
        .cloned()
        .unwrap_or_default();
    html.push_str(&format!(
        "<div class=\"seg sm\" role=\"tablist\" aria-label=\"Ordenar por\"><button class=\"{}\" data-met=\"total\">EXP TOTAL</button><button class=\"{}\" data-met=\"wk\">ESTA SEMANA</button></div></div><div class=\"sec\">{} · LIGA {}</div><p class=\"rksum mu\">{}</p><div class=\"rks\">",
        if metric == "total" { "sel" } else { "" },
        if metric == "wk" { "sel" } else { "" },
        if world {
            "🌎 MUNDIAL".to_owned()
        } else {
            format!(
                "{} {}",
                input.get("countryFlagHtml").and_then(Value::as_str).unwrap_or_default(),
                escape_html(&field_text(input, "countryName").to_uppercase())
            )
        },
        escape_html(&field_text(input, "league").to_uppercase()),
        if !rows.is_empty() {
            if input.get("hasRank").is_some_and(truthy) {
                let capped = if input.get("capped").is_some_and(truthy) {
                    "+"
                } else {
                    ""
                };
                format!(
                    "Tu puesto: <b>#{}{}</b>",
                    escape_html(&field_text(input, "meRank")),
                    capped
                )
            } else if input.get("myLeague").is_some_and(truthy) {
                "Aún sin EXP en esta clasificación".to_owned()
            } else {
                "Tú estás en otra liga".to_owned()
            }
        } else {
            String::new()
        }
    ));
    for row in &rows {
        html.push_str(&render_rank_row(row));
    }
    if rows.is_empty() {
        html.push_str(&format!(
            "<p class=\"aempty\">{}</p>",
            escape_html(&field_text(input, "emptyText"))
        ));
    }
    if input.get("cut").is_some_and(truthy) {
        html.push_str("<div class=\"zone\">· · ·</div>");
        if let Some(me) = input.get("cutRow") {
            html.push_str(&render_rank_row(me));
        }
    }
    html.push_str("</div>");
    if input.get("error").is_some_and(truthy) {
        html.push_str("<p class=\"aempty\">No se pudo cargar el ranking. Inténtalo de nuevo.</p>");
    }
    if input.get("hasMore").is_some_and(truthy) {
        html.push_str("<button class=\"pbtn more\" data-more>VER MÁS</button>");
    }
    json!(html)
}

fn render_clan_badge(input: &Value, size: usize) -> String {
    format!(
        "<span class=\"cbadge\" style=\"--cc:{};width:{size}px;height:{size}px;font-size:{}px\" aria-hidden=\"true\">{}</span>",
        escape_html(&field_text(input, "color")),
        size as f64 * 0.5,
        escape_html(&field_text(input, "emoji"))
    )
}

fn render_clan_count(input: &Value) -> String {
    let full = input.get("full").is_some_and(truthy);
    format!(
        "<span class=\"ccount{}\">{}/{}{}</span>",
        if full { " full" } else { "" },
        escape_html(&field_text(input, "n")),
        escape_html(&field_text(input, "max")),
        if full { " · LLENO" } else { "" }
    )
}

fn render_clan_invites(input: &Value) -> String {
    let invites = input
        .get("invites")
        .and_then(Value::as_array)
        .cloned()
        .unwrap_or_default();
    if invites.is_empty() {
        return String::new();
    }
    let mut html = String::from("<div class=\"sec\">INVITACIONES</div><div class=\"clist\">");
    for invite in invites {
        let clan = invite.get("clan").unwrap_or(&Value::Null);
        html.push_str(&format!(
            "<div class=\"crow2\">{}<span class=\"cnm2\"><b>{}</b><small>{} te invitó · {}/{}</small></span><button class=\"pbtn sm\" data-a=\"acc\" data-id=\"{}\">Aceptar</button><button class=\"pbtn sm\" data-a=\"dec\" data-id=\"{}\">✕</button></div>",
            render_clan_badge(clan, 46),
            escape_html(&field_text(clan, "name")),
            escape_html(&field_text(&invite, "inviter")),
            escape_html(&field_text(clan, "n")),
            escape_html(&field_text(&invite, "max")),
            escape_html(&field_text(&invite, "id")),
            escape_html(&field_text(&invite, "id"))
        ));
    }
    html.push_str("</div>");
    html
}

fn render_clan_detail(input: &Value) -> String {
    let mine = input.get("mine").is_some_and(truthy);
    let leader = input.get("leader").is_some_and(truthy);
    let open = input.get("open").is_some_and(truthy);
    let full = input.get("full").is_some_and(truthy);
    let mut html = String::new();
    if open {
        html.push_str("<button class=\"plink back\" data-a=\"back\">← CLANES</button>");
    }
    html.push_str(&format!(
        "<div class=\"chead\">{}<div><h2>{}</h2><p class=\"mu\">{}</p><p class=\"cmeta\">{} · ⚡ {} esta semana · Fundado {}</p></div></div>",
        render_clan_badge(input, 84),
        escape_html(&field_text(input, "name")),
        escape_html(&field_text(input, "description")),
        render_clan_count(input),
        escape_html(&field_text(input, "weeklyXp")),
        escape_html(&field_text(input, "created"))
    ));
    if mine {
        html.push_str("<div class=\"pact\">");
        if leader {
            html.push_str(&format!(
                "<button class=\"big blue wide\" data-a=\"invite\"{}>+ INVITAR</button>",
                if full { " disabled" } else { "" }
            ));
        }
        html.push_str(&format!(
            "<button class=\"pbtn danger\" data-a=\"leave\">{}</button></div>",
            if leader {
                "DISOLVER CLAN"
            } else {
                "SALIR DEL CLAN"
            }
        ));
        html.push_str("<div class=\"seg\" role=\"tablist\" aria-label=\"Secciones del clan\">");
        let sub = field_text(input, "sub");
        for (key, label) in [
            ("members", "MIEMBROS"),
            ("chat", "💬 CHAT"),
            ("war", "⚔️ GUERRA"),
        ] {
            let selected = sub == key;
            html.push_str(&format!(
                "<button role=\"tab\" aria-selected=\"{selected}\" class=\"{}\" data-sub=\"{key}\">{label}</button>",
                if selected { "sel" } else { "" }
            ));
        }
        html.push_str("</div>");
    } else {
        let already_in_clan = input.get("alreadyInClan").is_some_and(truthy);
        let (disabled, label) = if full {
            (true, "CLAN LLENO")
        } else if already_in_clan {
            (true, "YA ESTÁS EN UN CLAN")
        } else {
            (false, "UNIRME AL CLAN")
        };
        html.push_str(&format!(
            "<div class=\"pact\"><button class=\"big wide\" data-a=\"join\" data-id=\"{}\"{}>{label}</button></div>",
            escape_html(&field_text(input, "id")),
            if disabled { " disabled" } else { "" }
        ));
    }
    if mine && field_text(input, "sub") != "members" {
        html.push_str(&format!(
            "<div id=\"cl-sub\" class=\"cl-sub\" data-panel=\"{}\"></div>",
            escape_html(&field_text(input, "sub"))
        ));
    } else {
        html.push_str(&format!(
            "<div class=\"sec\">MIEMBROS · {}/{}</div><div class=\"bar cbar\" aria-label=\"Ocupación del clan\"><i style=\"width:{}%\"></i></div><div class=\"rks\">",
            escape_html(&field_text(input, "n")),
            escape_html(&field_text(input, "max")),
            escape_html(&field_text(input, "occupancy"))
        ));
        if let Some(members) = input.get("members").and_then(Value::as_array) {
            for member in members {
                let me = member.get("me").is_some_and(truthy);
                let can_manage = leader && !me;
                let role = field_text(member, "role");
                let coleader = role == "coleader";
                let member_name = if me {
                    "Tú".to_owned()
                } else {
                    field_text(member, "name")
                };
                html.push_str(&format!(
                    "<div class=\"rk rkb2\"><button class=\"rk rkb{}\" data-player=\"{}\"><span class=\"n\">{}</span>{}<span class=\"nm\">{} {}{}</span><b>⚡ {}</b></button>",
                    if me { " me" } else { "" },
                    escape_html(&field_text(member, "id")),
                    escape_html(&field_text(member, "rank")),
                    member.get("avatarHtml").and_then(Value::as_str).unwrap_or_default(),
                    escape_html(&member_name),
                    member.get("flagHtml").and_then(Value::as_str).unwrap_or_default(),
                    if member.get("leader").is_some_and(truthy) {
                        "<i title=\"Fundador\">👑</i>"
                    } else if coleader {
                        "<i title=\"Colíder\">⭐</i>"
                    } else {
                        ""
                    },
                    escape_html(&field_text(member, "weeklyXp"))
                ));
                if can_manage {
                    let role_action = if coleader { "member" } else { "coleader" };
                    let role_title = if coleader {
                        "Quitar colíder"
                    } else {
                        "Nombrar colíder"
                    };
                    html.push_str(&format!(
                        "<button class=\"pbtn sm\" data-a=\"role\" data-id=\"{}\" data-role=\"{role_action}\" title=\"{role_title}\" aria-label=\"{role_title} a {}\">{}</button><button class=\"pbtn sm\" data-a=\"kick\" data-id=\"{}\" aria-label=\"Expulsar a {}\">✕</button>",
                        escape_html(&field_text(member, "id")),
                        escape_html(&field_text(member, "name")),
                        if coleader { "⭐✕" } else { "⭐" },
                        escape_html(&field_text(member, "id")),
                        escape_html(&field_text(member, "name"))
                    ));
                }
                html.push_str("</div>");
            }
        }
        html.push_str("</div>");
    }
    html
}

fn render_clan_list(input: &Value) -> String {
    let mut html = format!(
        "<div class=\"cfilters\"><input class=\"inp\" id=\"cq\" placeholder=\"Buscar clan…\" value=\"{}\" autocomplete=\"off\" aria-label=\"Buscar clan\"><label class=\"rad\"><input type=\"checkbox\" id=\"co\"{}><span>Solo con espacio</span></label></div><div class=\"sec\">CLANES · POR EXP SEMANAL</div><div class=\"clist\">",
        escape_html(&field_text(input, "query")),
        if input.get("onlyOpen").is_some_and(truthy) {
            " checked"
        } else {
            ""
        }
    );
    let clans = input
        .get("clans")
        .and_then(Value::as_array)
        .cloned()
        .unwrap_or_default();
    if clans.is_empty() {
        html.push_str("<p class=\"aempty\">No hay clanes con ese nombre.</p>");
    } else {
        for (index, clan) in clans.iter().enumerate() {
            html.push_str(&format!(
                "<button class=\"crow2\" data-open=\"{}\"><span class=\"n\">{}</span>{}<span class=\"cnm2\"><b>{}{}</b><small>{}</small></span><b class=\"mu\">⚡ {}</b></button>",
                escape_html(&field_text(clan, "id")),
                index + 1,
                render_clan_badge(clan, 46),
                escape_html(&field_text(clan, "name")),
                if clan.get("mine").is_some_and(truthy) {
                    " · TU CLAN"
                } else {
                    ""
                },
                render_clan_count(clan),
                escape_html(&field_text(clan, "weeklyXp"))
            ));
        }
    }
    html.push_str("</div>");
    html
}

fn render_clan_empty(input: &Value) -> String {
    let mut html = format!(
        "<div class=\"cempty\"><div class=\"cbig\">🛡️</div><h2>Aún no tienes clan</h2><p class=\"mu\">Estudia en equipo: un clan reúne hasta {} personas y suma su EXP semanal.</p><button class=\"big wide\" data-a=\"new\">CREAR UN CLAN</button><button class=\"pbtn wide\" data-tab=\"explore\">EXPLORAR CLANES</button></div>",
        escape_html(&field_text(input, "max"))
    );
    html.push_str(&render_clan_invites(input));
    html
}

fn render_clan_create_modal(input: &Value) -> String {
    let mut html = format!(
        "<div class=\"pm\" role=\"dialog\" aria-modal=\"true\" aria-label=\"Crear clan\"><div class=\"pmc\"><h2>Crear un clan</h2><p class=\"mu note\">Hasta {} personas por clan. Serás el fundador.</p><label>Nombre<input class=\"inp\" id=\"cnm\" maxlength=\"24\" value=\"{}\" placeholder=\"Ej. Los Integrales\"></label><label>Descripción (opcional)<input class=\"inp\" id=\"cds\" maxlength=\"120\" value=\"{}\" placeholder=\"¿De qué trata tu clan?\"></label><div class=\"pg\"><span>Emblema</span>",
        escape_html(&field_text(input, "max")),
        escape_html(&field_text(input, "name")),
        escape_html(&field_text(input, "description"))
    );
    if let Some(emojis) = input.get("emojis").and_then(Value::as_array) {
        let selected = field_text(input, "emoji");
        for emoji in emojis {
            let emoji = js_string(emoji);
            let value = escape_html(&emoji);
            html.push_str(&format!(
                "<button class=\"cat{}\" data-pick=\"emoji\" data-v=\"{value}\">{value}</button>",
                if emoji == selected { " sel" } else { "" }
            ));
        }
    }
    html.push_str("</div><div class=\"pg\"><span>Color</span>");
    if let Some(colors) = input.get("colors").and_then(Value::as_array) {
        let selected = field_text(input, "color");
        for color in colors {
            let value = escape_html(&js_string(color));
            html.push_str(&format!(
                "<button class=\"sw{}\" data-pick=\"color\" data-v=\"{value}\" style=\"background:{value}\" aria-label=\"Color {value}\"></button>",
                if value == selected { " sel" } else { "" }
            ));
        }
    }
    html.push_str(&format!(
        "</div><p class=\"rerr\" role=\"alert\">{}</p><div class=\"prow\"><button class=\"pbtn\" data-a=\"cancel\">Cancelar</button><button class=\"big\" data-a=\"create\">Crear clan</button></div></div></div>",
        escape_html(&field_text(input, "error"))
    ));
    html
}

fn render_clan_invite_modal(input: &Value) -> String {
    let mut html = format!(
        "<div class=\"pm\" role=\"dialog\" aria-modal=\"true\" aria-label=\"Invitar\"><div class=\"pmc\"><h2>Invitar al clan</h2><p class=\"mu note\">{}/{} miembros. La persona invitada decide si acepta.</p><input class=\"inp\" id=\"iq\" placeholder=\"Buscar por nombre o usuario…\" value=\"{}\" autocomplete=\"off\" aria-label=\"Buscar jugador\"><div class=\"plist inv\">",
        escape_html(&field_text(input, "members")),
        escape_html(&field_text(input, "max")),
        escape_html(&field_text(input, "query"))
    );
    let candidates = input
        .get("candidates")
        .and_then(Value::as_array)
        .cloned()
        .unwrap_or_default();
    if candidates.is_empty() {
        html.push_str("<p class=\"aempty\">No hay jugadores sin clan con ese nombre.</p>");
    } else {
        for candidate in candidates {
            let id = escape_html(&field_text(&candidate, "id"));
            html.push_str(&format!(
                "<div class=\"pf\">{}<div class=\"pn\"><b>{} {}</b><small>{}</small></div><button class=\"pbtn sm\" data-a=\"inv\" data-id=\"{id}\"{}>Invitar</button></div>",
                candidate.get("avatarHtml").and_then(Value::as_str).unwrap_or_default(),
                escape_html(&field_text(&candidate, "name")),
                candidate.get("flagHtml").and_then(Value::as_str).unwrap_or_default(),
                if candidate.get("friend").is_some_and(truthy) {
                    "Tu amigo"
                } else {
                    "Sin clan"
                },
                if input.get("full").is_some_and(truthy) {
                    " disabled"
                } else {
                    ""
                }
            ));
        }
    }
    html.push_str(&format!(
        "</div><p class=\"rerr\" role=\"alert\">{}</p><div class=\"prow\"><button class=\"big\" data-a=\"cancel\">Listo</button></div></div></div>",
        escape_html(&field_text(input, "error"))
    ));
    html
}

fn render_clan_leave_modal(input: &Value) -> String {
    let leader = input.get("leader").is_some_and(truthy);
    format!(
        "<div class=\"pm\" role=\"dialog\" aria-modal=\"true\" aria-label=\"Salir del clan\"><div class=\"pmc\"><h2>{}</h2><p class=\"mu note\">{}</p><div class=\"prow\"><button class=\"pbtn\" data-a=\"cancel\">Cancelar</button><button class=\"big red\" data-a=\"doleave\">{}</button></div></div></div>",
        if leader {
            format!("¿Disolver {}?", escape_html(&field_text(input, "name")))
        } else {
            format!("¿Salir de {}?", escape_html(&field_text(input, "name")))
        },
        if leader {
            "Eres el fundador: al salir, el clan se disuelve para todos."
        } else {
            "Podrás unirte a otro clan cuando quieras."
        },
        if leader { "Disolver" } else { "Salir" }
    )
}



/// Ordena los miembros del clan por EXP semanal y asigna puestos estables.
pub fn clan_member_ranking(input: &Value) -> Value {
    let mut members = input
        .get("members")
        .and_then(Value::as_array)
        .cloned()
        .unwrap_or_default();
    members.sort_by(|left, right| {
        field_number(right, "xp")
            .partial_cmp(&field_number(left, "xp"))
            .unwrap_or(std::cmp::Ordering::Equal)
    });
    let ranked = members
        .into_iter()
        .enumerate()
        .map(|(index, mut member)| {
            if let Some(object) = member.as_object_mut() {
                object.insert("rank".to_owned(), json!(index + 1));
            }
            member
        })
        .collect::<Vec<_>>();
    json!(ranked)
}

#[cfg(test)]
mod clan_member_ranking_tests {
    use super::clan_member_ranking;
    use serde_json::json;

    #[test]
    fn ranks_weekly_xp_descending_and_preserves_input_order_for_ties() {
        let ranked = clan_member_ranking(&json!({
            "members":[
                {"id":"first","xp":10},
                {"id":"top-a","xp":30},
                {"id":"top-b","xp":30},
                {"id":"zero","xp":0}
            ]
        }));
        assert_eq!(ranked[0]["id"], "top-a");
        assert_eq!(ranked[0]["rank"], 1);
        assert_eq!(ranked[1]["id"], "top-b");
        assert_eq!(ranked[1]["rank"], 2);
        assert_eq!(ranked[2]["id"], "first");
        assert_eq!(ranked[2]["rank"], 3);
        assert_eq!(ranked[3]["id"], "zero");
        assert_eq!(ranked[3]["rank"], 4);
    }

    #[test]
    fn handles_empty_member_lists() {
        assert_eq!(clan_member_ranking(&json!({"members":[]})), json!([]));
    }
}


pub fn render_clans(input: &Value) -> Value {
    let mut html = String::from("<h1 class=\"ph\">Clanes</h1>");
    let open = input.get("open").is_some_and(truthy);
    let mine = input.get("hasMine").is_some_and(truthy);
    if !open {
        let tab = field_text(input, "tab");
        html.push_str(&format!(
            "<div class=\"seg\" role=\"tablist\" aria-label=\"Clanes\"><button role=\"tab\" aria-selected=\"{}\" class=\"{}\" data-tab=\"mine\">MI CLAN</button><button role=\"tab\" aria-selected=\"{}\" class=\"{}\" data-tab=\"explore\">EXPLORAR</button></div>",
            tab == "mine",
            if tab == "mine" { "sel" } else { "" },
            tab == "explore",
            if tab == "explore" { "sel" } else { "" }
        ));
        if !mine {
            html.push_str("<button class=\"pbtn wide newc\" data-a=\"new\">+ CREAR CLAN</button>");
        }
    }
    match field_text(input, "body").as_str() {
        "detail" => html.push_str(&render_clan_detail(
            input.get("clan").unwrap_or(&Value::Null),
        )),
        "empty" => html.push_str(&render_clan_empty(input)),
        _ => html.push_str(&render_clan_list(input)),
    }
    match field_text(input, "modal").as_str() {
        "create" => html.push_str(&render_clan_create_modal(
            input.get("createModal").unwrap_or(&Value::Null),
        )),
        "invite" => html.push_str(&render_clan_invite_modal(
            input.get("inviteModal").unwrap_or(&Value::Null),
        )),
        "leave" => html.push_str(&render_clan_leave_modal(
            input.get("leaveModal").unwrap_or(&Value::Null),
        )),
        _ => {}
    }
    json!(html)
}

pub fn render_clan_chat_shell() -> Value {
    json!("<div class=\"ch-log\" id=\"ch-log\" role=\"log\" aria-live=\"polite\" tabindex=\"0\"></div><p class=\"rerr\" role=\"alert\" id=\"ch-err\"></p><div class=\"ch-in\"><input class=\"inp\" id=\"ch-text\" maxlength=\"500\" placeholder=\"Escribe al clan…\" autocomplete=\"off\" aria-label=\"Mensaje para el clan\"><button class=\"big\" id=\"ch-send\">Enviar</button></div>")
}

pub fn render_clan_chat_messages(input: &Value) -> Value {
    let messages = input
        .get("messages")
        .and_then(Value::as_array)
        .cloned()
        .unwrap_or_default();
    if messages.is_empty() {
        return json!("<p class=\"aempty\">Aún no hay mensajes. ¡Saluda a tu clan!</p>");
    }
    let moderator = input.get("moderator").is_some_and(truthy);
    let mut html = String::new();
    for message in messages {
        if field_text(&message, "kind") == "system" {
            html.push_str(&format!(
                "<div class=\"ch-sys\">{}</div>",
                escape_html(&field_text(&message, "body"))
            ));
        } else {
            let mine = message.get("mine").is_some_and(truthy);
            let can_delete = field_text(&message, "kind") == "text" && (mine || moderator);
            html.push_str(&format!(
                "<div class=\"ch-m{}\" data-id=\"{}\">",
                if mine { " mine" } else { "" },
                escape_html(&field_text(&message, "id"))
            ));
            if !mine {
                html.push_str(&format!(
                    "<button class=\"ch-n plk\" data-player=\"{}\">{}</button>",
                    escape_html(&field_text(&message, "user")),
                    escape_html(&field_text(&message, "name"))
                ));
            }
            html.push_str(&format!(
                "<div class=\"ch-b\"><span>{}</span><small>{}",
                escape_html(&field_text(&message, "body")),
                escape_html(&field_text(&message, "time"))
            ));
            if can_delete {
                html.push_str(&format!(
                    " <button class=\"ch-x\" data-del=\"{}\" aria-label=\"Borrar mensaje\">✕</button>",
                    escape_html(&field_text(&message, "id"))
                ));
            }
            html.push_str("</small></div></div>");
        }
    }
    json!(html)
}

fn render_war_side(input: &Value, class: &str) -> String {
    format!(
        "<div class=\"wr-side {class}\"><span class=\"wr-em\" style=\"--cc:{}\">{}</span><b>{}</b><div class=\"wr-n\">{}</div><small>lecciones</small></div>",
        escape_html(&field_text(input, "color")),
        escape_html(&field_text(input, "emoji")),
        escape_html(&field_text(input, "name")),
        escape_html(&field_text(input, "lessons"))
    )
}

fn render_war_players(input: &Value, mine: bool) -> String {
    let mut html = String::from("<ol class=\"wr-pl\">");
    if let Some(players) = input.get("players").and_then(Value::as_array) {
        for player in players
            .iter()
            .filter(|player| player.get("mine").is_some_and(truthy) == mine)
        {
            let display_name = if player.get("me").is_some_and(truthy) {
                "Tú".to_owned()
            } else {
                field_text(player, "name")
            };
            html.push_str(&format!(
                "<li{}><span>{}</span><b>{}</b></li>",
                if player.get("me").is_some_and(truthy) {
                    " class=\"me\""
                } else {
                    ""
                },
                escape_html(&display_name),
                escape_html(&field_text(player, "lessons"))
            ));
        }
    }
    html.push_str("</ol>");
    html
}

fn render_war_history(input: &Value) -> String {
    let record = input.get("record").unwrap_or(&Value::Null);
    let wins = number(record.get("wins")).max(0.0) as usize;
    let losses = number(record.get("losses")).max(0.0) as usize;
    let draws = number(record.get("draws")).max(0.0) as usize;
    if wins + losses + draws == 0 {
        return String::new();
    }
    let mut html = format!(
        "<div class=\"sec\">HISTORIAL · {wins}G {losses}P {draws}E</div><div class=\"du-hist\">"
    );
    if let Some(wars) = input.get("wars").and_then(Value::as_array) {
        for war in wars.iter().take(5) {
            let result = field_text(war, "result");
            let (class, icon) = match result.as_str() {
                "win" => ("win", "🏆"),
                "loss" => ("lose", "💥"),
                _ => ("draw", "🤝"),
            };
            html.push_str(&format!(
                "<div class=\"du-h {class}\"><span>{icon} vs {} ({} vs {})</span><b>{}–{}</b></div>",
                escape_html(&field_text(war, "opponent")),
                escape_html(&field_text(war, "size")),
                escape_html(&field_text(war, "size")),
                escape_html(&field_text(war, "mine")),
                escape_html(&field_text(war, "theirs"))
            ));
        }
    }
    html.push_str("</div>");
    html
}

pub fn render_clan_war(input: &Value) -> Value {
    let state = input.get("state").unwrap_or(&Value::Null);
    let mut html = String::new();
    if state.is_null() {
        html.push_str("<p class=\"mu\">Cargando guerra…</p>");
    } else if !state.get("ok").is_some_and(truthy) {
        html.push_str(&format!(
            "<p class=\"aempty\">{}</p>",
            escape_html(&field_text(state, "why"))
        ));
    } else if let Some(war) = state.get("war").filter(|war| !war.is_null()) {
        let you = war.get("you").unwrap_or(&Value::Null);
        let them = war.get("them").unwrap_or(&Value::Null);
        let you_lessons = number(you.get("lessons")).max(0.0);
        let them_lessons = number(them.get("lessons")).max(0.0);
        let total = (you_lessons + them_lessons).max(1.0);
        let mine = war.get("mine").unwrap_or(&Value::Null);
        html.push_str(&format!(
            "<div class=\"wr-board\">{}<div class=\"wr-mid\"><b>VS</b><small>{} vs {}</small></div>{}</div><div class=\"wr-bar\" aria-hidden=\"true\"><i style=\"width:{}%\"></i></div><p class=\"wr-time\">⏱ Termina en <b data-until=\"{}\"></b></p><p class=\"mu wr-help\">Gana el clan que termine <b>más lecciones</b> en Aprender (no cuentan los repasos). Cada integrante aporta hasta {}.</p>",
            render_war_side(you, "you"),
            escape_html(&field_text(war, "size")),
            escape_html(&field_text(war, "size")),
            render_war_side(them, "them"),
            you_lessons / total * 100.0,
            escape_html(&field_text(war, "endsAt")),
            escape_html(&field_text(mine, "cap"))
        ));
        if mine.get("onRoster").is_some_and(truthy) {
            html.push_str(&format!(
                "<div class=\"wr-me\">Tu aporte: <b>{}</b> / {} lecciones</div>",
                escape_html(&field_text(mine, "lessons")),
                escape_html(&field_text(mine, "cap"))
            ));
        } else {
            html.push_str("<div class=\"wr-me off\">No estás en la lista de esta guerra (participan los más activos del clan).</div>");
        }
        html.push_str(&format!(
            "<div class=\"wr-cols\"><div><div class=\"sec\">TU CLAN</div>{}</div><div><div class=\"sec\">RIVAL</div>{}</div></div>",
            render_war_players(war, true),
            render_war_players(war, false)
        ));
    } else if let Some(queue) = state.get("queue").filter(|queue| !queue.is_null()) {
        html.push_str(&format!(
            "<div class=\"du-wait\"><div class=\"cbig\">🔎</div><h2>Buscando un clan rival…</h2><p class=\"mu\">Guerra de {} contra {}. Se empareja con otro clan que busque el mismo tamaño.</p>{}</div>",
            escape_html(&field_text(queue, "size")),
            escape_html(&field_text(queue, "size")),
            if state.get("canSearch").is_some_and(truthy) {
                "<button class=\"pbtn wide\" data-w=\"cancel\">CANCELAR BÚSQUEDA</button>"
            } else {
                ""
            }
        ));
    } else {
        if let Some(last) = state.get("last").filter(|last| !last.is_null()) {
            let winner = field_text(last, "winner");
            let (icon, title) = match winner.as_str() {
                "you" => ("🏆", "¡Ganaron la guerra!"),
                "them" => ("🛡️", "Perdieron la guerra"),
                _ => ("🤝", "Empate"),
            };
            let you = last.get("you").unwrap_or(&Value::Null);
            let them = last.get("them").unwrap_or(&Value::Null);
            html.push_str(&format!(
                "<div class=\"wr-last {}\"><div class=\"cbig\">{icon}</div><h3>{title}</h3><p class=\"mu\">{} {} – {} {}</p></div>",
                escape_html(&winner),
                escape_html(&field_text(you, "name")),
                escape_html(&field_text(you, "lessons")),
                escape_html(&field_text(them, "lessons")),
                escape_html(&field_text(them, "name"))
            ));
        }
        html.push_str(&format!(
            "<div class=\"du-wait\"><div class=\"cbig\">⚔️</div><h2>Guerra de clanes</h2><p class=\"mu\">Dos clanes compiten {} horas: gana el que termine más lecciones. Participan los integrantes más activos de cada clan.</p>",
            escape_html(&field_text(state, "hours"))
        ));
        if state.get("canSearch").is_some_and(truthy) {
            let selected_size = field_text(input, "size");
            html.push_str("<div class=\"sec\">TAMAÑO DE LA GUERRA</div><div class=\"du-chips\">");
            if let Some(sizes) = state.get("sizes").and_then(Value::as_array) {
                for size in sizes {
                    let size = js_string(size);
                    let selected = size == selected_size;
                    html.push_str(&format!(
                        "<button class=\"du-chip{}\" data-w=\"size\" data-n=\"{}\">{} vs {}</button>",
                        if selected { " sel" } else { "" },
                        escape_html(&size),
                        escape_html(&size),
                        escape_html(&size)
                    ));
                }
            }
            html.push_str(
                "</div><button class=\"big wide\" data-w=\"search\">⚔️ BUSCAR GUERRA</button>",
            );
        } else {
            html.push_str(
                "<p class=\"mu\">Solo el fundador y los colíderes pueden buscar guerra.</p>",
            );
        }
        html.push_str("</div>");
    }
    html.push_str(&format!(
        "<p class=\"rerr\" role=\"alert\">{}</p>",
        escape_html(&field_text(input, "message"))
    ));
    html.push_str(&render_war_history(
        input.get("history").unwrap_or(&Value::Null),
    ));
    json!(html)
}

fn duel_tier_name(tier: &Value) -> &'static str {
    match number(Some(tier)) as usize {
        1 => "Básico",
        2 => "Medio",
        3 => "Avanzado",
        _ => "",
    }
}

fn duel_program_name(input: &Value, id: &str) -> String {
    input
        .get("programs")
        .and_then(Value::as_array)
        .and_then(|programs| {
            programs
                .iter()
                .find(|program| field_text(program, "id") == id)
        })
        .map(|program| field_text(program, "name"))
        .filter(|name| !name.is_empty())
        .unwrap_or_else(|| id.to_owned())
}

fn render_duel_lobby(input: &Value) -> String {
    let current = input.get("current").unwrap_or(&Value::Null);
    let programs = input
        .get("programs")
        .and_then(Value::as_array)
        .map(Vec::as_slice)
        .unwrap_or_default();
    let program_id = field_text(input, "programId");
    let selected_tier = number(input.get("tier")) as usize;
    let mut html = String::new();
    if let Some(incoming) = current.get("incoming").and_then(Value::as_array) {
        for invite in incoming {
            let course_id = field_text(invite, "courseId");
            let tier = duel_tier_name(invite.get("tier").unwrap_or(&Value::Null));
            html.push_str(&format!(
                "<div class=\"du-inc\"><span>⚔️ <b>{}</b> te reta · {} · {tier}</span><button class=\"pbtn sm\" data-a=\"accept\" data-id=\"{}\">Aceptar</button><button class=\"pbtn sm\" data-a=\"decline\" data-id=\"{}\">✕</button></div>",
                escape_html(&field_text(invite, "from")),
                escape_html(&duel_program_name(input, &course_id)),
                escape_html(&field_text(invite, "id")),
                escape_html(&field_text(invite, "id"))
            ));
        }
    }
    if let Some(queue) = current.get("queue").filter(|queue| !queue.is_null()) {
        let course_id = field_text(queue, "courseId");
        let tier = duel_tier_name(queue.get("tier").unwrap_or(&Value::Null));
        html.push_str(&format!(
            "<h1 class=\"ph\">Duelo 1vs1</h1><div class=\"du-wait\"><div class=\"cbig\">🔎</div><h2>Buscando rival…</h2><p class=\"mu\">{} · {tier} · <span data-since=\"{}\"></span></p><button class=\"pbtn wide\" data-a=\"unqueue\">CANCELAR</button></div>",
            escape_html(&duel_program_name(input, &course_id)),
            escape_html(&field_text(queue, "since"))
        ));
        return html;
    }
    if programs.is_empty() {
        html.push_str("<p class=\"aempty\">Aún no hay duelos disponibles.</p>");
        return html;
    }
    html.push_str(
        "<h1 class=\"ph\">Duelo 1vs1</h1><p class=\"mu du-intro\">Los dos reciben el mismo problema de tu programa. Gana cada punto quien lo resuelva primero; el mejor de 3 se lleva el duelo. Si fallas, esperas unos segundos antes de intentar otra vez.</p><div class=\"sec\">PROGRAMA</div><div class=\"du-chips\">",
    );
    for program in programs {
        let id = field_text(program, "id");
        let selected = id == program_id;
        html.push_str(&format!(
            "<button class=\"du-chip{}\" data-a=\"prog\" data-id=\"{}\">{} {}</button>",
            if selected { " sel" } else { "" },
            escape_html(&id),
            escape_html(&field_text(program, "badge")),
            escape_html(&field_text(program, "name"))
        ));
    }
    html.push_str("</div><div class=\"sec\">NIVEL</div><div class=\"du-chips\">");
    if let Some(program) = programs
        .iter()
        .find(|program| field_text(program, "id") == program_id)
    {
        if let Some(tiers) = program.get("tiers").and_then(Value::as_array) {
            for tier in tiers {
                let tier_number = number(tier.get("tier")) as usize;
                let selected = tier_number == selected_tier;
                html.push_str(&format!(
                    "<button class=\"du-chip{}\" data-a=\"tier\" data-id=\"{}\"><b>{}</b><small>{}</small></button>",
                    if selected { " sel" } else { "" },
                    escape_html(&field_text(tier, "tier")),
                    duel_tier_name(tier.get("tier").unwrap_or(&Value::Null)),
                    escape_html(&field_text(tier, "label"))
                ));
            }
        }
    }
    html.push_str(&format!(
        "</div><p class=\"rerr\" role=\"alert\">{}</p><button class=\"big wide\" data-a=\"queue\">⚔️ BUSCAR RIVAL</button><button class=\"pbtn wide\" data-a=\"friends\">{}</button>",
        escape_html(&field_text(input, "message")),
        if input.get("pick").is_some_and(truthy) {
            "OCULTAR AMIGOS"
        } else {
            "RETAR A UN AMIGO"
        }
    ));
    if input.get("pick").is_some_and(truthy) {
        let friends = input
            .get("friends")
            .and_then(Value::as_array)
            .map(Vec::as_slice)
            .unwrap_or_default();
        if friends.is_empty() {
            html.push_str("<div class=\"plist inv\"><p class=\"aempty\">Aún no tienes amigos. Agrégalos desde Ligas o desde su perfil.</p></div>");
        } else {
            html.push_str("<div class=\"plist inv\">");
            for friend in friends {
                let name = field_text(friend, "name");
                let initial = field_text(friend, "initial");
                html.push_str(&format!(
                    "<div class=\"pf\"><span class=\"av\" style=\"background:hsl({} 55% 45%)\">{}</span><div class=\"pn\"><b>{}</b></div><button class=\"pbtn sm\" data-a=\"challenge\" data-id=\"{}\">Retar</button></div>",
                    escape_html(&field_text(friend, "avatarColor")),
                    escape_html(&initial),
                    escape_html(&name),
                    escape_html(&field_text(friend, "id"))
                ));
            }
            html.push_str("</div>");
        }
    }
    let history = input.get("history").unwrap_or(&Value::Null);
    let wins = number(history.get("wins")).max(0.0) as usize;
    let losses = number(history.get("losses")).max(0.0) as usize;
    let draws = number(history.get("draws")).max(0.0) as usize;
    if wins + losses + draws > 0 {
        html.push_str(&format!(
            "<div class=\"sec\">TUS ÚLTIMOS DUELOS · {wins}G {losses}P {draws}E</div><div class=\"du-hist\">"
        ));
        if let Some(recent) = history.get("recent").and_then(Value::as_array) {
            for match_result in recent {
                let result = field_text(match_result, "result");
                let icon = match result.as_str() {
                    "win" => "🏆",
                    "lose" => "💥",
                    _ => "🤝",
                };
                html.push_str(&format!(
                    "<div class=\"du-h {}\"><span>{icon} vs {}</span><b>{}–{}</b></div>",
                    escape_html(&result),
                    escape_html(&field_text(match_result, "opponent")),
                    escape_html(&field_text(match_result, "you")),
                    escape_html(&field_text(match_result, "them"))
                ));
            }
        }
        html.push_str("</div>");
    }
    html
}

fn render_duel_header(input: &Value, duel: &Value) -> String {
    let course_id = field_text(duel, "courseId");
    let round = number(duel.get("round")).max(0.0) as usize;
    let base_rounds =
        number(duel.get("rounds").and_then(|rounds| rounds.get("base"))).max(0.0) as usize;
    let round_label = if round > base_rounds {
        format!("desempate {}", round - base_rounds)
    } else {
        format!("problema {} de {base_rounds}", round.max(1))
    };
    format!(
        "<div class=\"du-score\"><div><small>TÚ</small><b>{}</b></div><div class=\"du-vs\">VS</div><div><small>{}</small><b>{}</b></div></div><p class=\"mu du-meta\">{} · {} · {round_label}</p>",
        escape_html(&field_text(duel.get("you").unwrap_or(&Value::Null), "score")),
        escape_html(&field_text(
            duel.get("opponent").unwrap_or(&Value::Null),
            "name"
        )),
        escape_html(&field_text(
            duel.get("opponent").unwrap_or(&Value::Null),
            "score"
        )),
        escape_html(&duel_program_name(input, &course_id)),
        duel_tier_name(duel.get("tier").unwrap_or(&Value::Null))
    )
}

fn render_duel_view(input: &Value, duel: &Value) -> String {
    let state = field_text(duel, "state");
    let id = escape_html(&field_text(duel, "id"));
    let opponent = duel.get("opponent").unwrap_or(&Value::Null);
    let opponent_name = escape_html(&field_text(opponent, "name"));
    let header = render_duel_header(input, duel);
    if state == "pending" {
        return format!(
            "{header}<div class=\"du-wait\"><div class=\"cbig\">⏳</div><h2>Esperando a {opponent_name}…</h2><p class=\"mu\">El reto caduca en <span data-until=\"{}\"></span></p><button class=\"pbtn wide\" data-a=\"cancel\" data-id=\"{id}\">CANCELAR RETO</button></div>",
            escape_html(&field_text(duel, "expiresAt"))
        );
    }
    if state == "active" {
        let phase = field_text(duel, "phase");
        if phase == "countdown" {
            return format!(
                "{header}<div class=\"du-wait\"><h2>¡Prepárate!</h2><div class=\"du-big\" data-until=\"{}\" data-fmt=\"n\"></div></div><button class=\"pbtn wide danger\" data-a=\"forfeit\" data-id=\"{id}\">ABANDONAR</button>",
                escape_html(&field_text(duel, "startsAt"))
            );
        }
        if phase == "between" {
            let history = duel
                .get("rounds")
                .and_then(|rounds| rounds.get("history"))
                .and_then(Value::as_array);
            let last = history.and_then(|items| items.last());
            let last_text = match last.map(|round| field_text(round, "winner")) {
                None => "…".to_string(),
                Some(winner) if winner == "you" => "✅ ¡Punto para ti!".to_string(),
                Some(winner) if winner == "opponent" => {
                    format!("😬 Punto para {opponent_name}")
                }
                _ => "⌛ Nadie lo resolvió a tiempo".to_string(),
            };
            return format!(
                "{header}<div class=\"du-wait\"><h2>{last_text}</h2><p class=\"mu\">Siguiente problema en <b data-until=\"{}\" data-fmt=\"n\"></b></p></div><button class=\"pbtn wide danger\" data-a=\"forfeit\" data-id=\"{id}\">ABANDONAR</button>",
                escape_html(&field_text(duel, "nextStartsAt"))
            );
        }
        let problem = duel.get("problem").unwrap_or(&Value::Null);
        let server_now = number(input.get("serverNow"));
        let locked = duel
            .get("lockedUntil")
            .is_some_and(|until| !until.is_null() && number(Some(until)) > server_now);
        return format!(
            "{header}<div class=\"du-play\"><div class=\"du-timer\">⏱ <b data-until=\"{}\"></b></div><div class=\"du-prompt\" role=\"heading\" aria-level=\"2\">{}</div><input id=\"du-ans\" class=\"inp\" autocomplete=\"off\" autocapitalize=\"off\" spellcheck=\"false\" inputmode=\"{}\" placeholder=\"Tu respuesta\" aria-label=\"Tu respuesta\" aria-describedby=\"du-prev du-hint\"><p class=\"du-prev\" id=\"du-prev\" aria-live=\"polite\"></p><p class=\"mu du-hint\" id=\"du-hint\">{}</p><p class=\"rerr\" role=\"alert\" id=\"du-msg\">{}</p><button class=\"big wide\" data-a=\"send\" id=\"du-send\"{}>{}</button><small class=\"mu\">Intentos restantes: {}</small></div><button class=\"pbtn wide danger\" data-a=\"forfeit\" data-id=\"{id}\">ABANDONAR</button>",
            escape_html(&field_text(duel, "endsAt")),
            escape_html(&field_text(problem, "prompt")),
            if field_text(problem, "kind") == "number" {
                "decimal"
            } else {
                "text"
            },
            escape_html(&field_text(problem, "hint")),
            escape_html(&field_text(input, "message")),
            if locked { " disabled" } else { "" },
            if locked { "ESPERA…" } else { "ENVIAR" },
            escape_html(&field_text(duel, "attemptsLeft"))
        );
    }
    let result = field_text(duel, "result");
    let rounds = duel
        .get("rounds")
        .and_then(|rounds| rounds.get("history"))
        .and_then(Value::as_array)
        .into_iter()
        .flatten()
        .map(|round| {
            let winner = field_text(round, "winner");
            let time = format!("{:.1}", number(round.get("ms")) / 1000.0);
            let score_text = match winner.as_str() {
                "you" => format!("tú {time} s"),
                "opponent" => format!("{opponent_name} {time} s"),
                _ => "sin resolver".to_string(),
            };
            format!(
                "<span class=\"du-r {}\">{}: {score_text}</span>",
                escape_html(&winner),
                escape_html(&field_text(round, "n"))
            )
        })
        .collect::<String>();
    let result_end = match result.as_str() {
        "win" => Some(("🏆", "¡Ganaste el duelo!")),
        "lose" => Some(("💥", "Perdiste esta vez")),
        "draw" => Some(("🤝", "Empate")),
        _ => None,
    };
    let mut html = header;
    if let Some((icon, title)) = result_end {
        html.push_str(&format!(
            "<div class=\"du-end {}\"><div class=\"cbig\">{icon}</div><h2>{title}</h2><div class=\"du-rounds\">{rounds}</div></div>",
            escape_html(&result)
        ));
    } else {
        let title = match state.as_str() {
            "declined" => "Reto rechazado",
            "cancelled" => "Reto cancelado",
            "expired" => "El reto caducó",
            _ => "Duelo terminado",
        };
        html.push_str(&format!(
            "<div class=\"du-end\"><div class=\"cbig\">⌛</div><h2>{title}</h2></div>"
        ));
    }
    html.push_str("<button class=\"big wide\" data-a=\"again\">LISTO</button>");
    html
}

pub fn render_duel(input: &Value) -> Value {
    match field_text(input, "view").as_str() {
        "loading" => {
            return json!(
                "<button class=\"plink back\" data-a=\"back\">← PRACTICAR</button><p class=\"mu du-load\">Cargando duelos…</p>"
            )
        }
        "error" => {
            return json!(format!(
                "<button class=\"plink back\" data-a=\"back\">← PRACTICAR</button><p class=\"aempty\">{}</p>",
                escape_html(&field_text(input, "message"))
            ))
        }
        _ => {}
    }
    let mut html =
        String::from("<button class=\"plink back\" data-a=\"back\">← PRACTICAR</button>");
    if let Some(duel) = input.get("duel").filter(|duel| !duel.is_null()) {
        html.push_str(&render_duel_view(input, duel));
    } else {
        html.push_str(&render_duel_lobby(input));
    }
    json!(html)
}

pub fn render_onboarding_step(input: &Value) -> Value {
    let index = number(input.get("index")).max(0.0) as usize;
    let steps = number(input.get("steps")).max(1.0) as usize;
    let big = input.get("big").is_some_and(truthy);
    let options = input.get("options").and_then(Value::as_array);
    let mut html = String::new();
    html.push_str("<div class=\"onbt\">");
    if index > 0 {
        html.push_str("<button class=\"back\" aria-label=\"Atrás\">←</button>");
    } else {
        html.push_str("<span></span>");
    }
    if !big {
        let progress = (index as f64 / steps.saturating_sub(1).max(1) as f64 * 100.0)
            .round()
            .clamp(0.0, 100.0);
        html.push_str(&format!(
            "<div class=\"prog\"><i style=\"width:{progress}%\"></i></div>"
        ));
    }
    let mascot = input
        .get("bullHtml")
        .and_then(Value::as_str)
        .unwrap_or_default();
    html.push_str(&format!(
        "</div><div class=\"onbm{}\"><div class=\"onbb\">{mascot}</div><div class=\"onbs\">{}</div></div><div class=\"onbc\">",
        if big { " onbbig" } else { "" },
        escape_html(&field_text(input, "say"))
    ));
    if let Some(options) = options {
        html.push_str(&format!(
            "<div class=\"onbo{}{}\">",
            if input.get("grid").is_some_and(truthy) {
                " grid"
            } else {
                ""
            },
            if input.get("row").is_some_and(truthy) {
                " row"
            } else {
                ""
            }
        ));
        for (index, option) in options.iter().enumerate() {
            let selected = option.get("selected").is_some_and(truthy);
            let icon_html = if let Some(bars) = option.get("iconBars").and_then(Value::as_f64) {
                let rects = (0..4)
                    .map(|bar| {
                        format!(
                            "<rect x=\"{}\" y=\"{}\" width=\"6\" height=\"{}\" rx=\"2\" fill=\"{}\"/>",
                            bar * 8,
                            20 - bar * 6,
                            6 + bar * 6,
                            if bar as f64 <= bars { "#1cb0f6" } else { "#2b4a5a" }
                        )
                    })
                    .collect::<String>();
                format!(
                    "<svg class=\"sig\" width=\"30\" height=\"26\" viewBox=\"0 0 30 26\" aria-hidden=\"true\">{rects}</svg>"
                )
            } else {
                option
                    .get("iconHtml")
                    .and_then(Value::as_str)
                    .unwrap_or_default()
                    .to_owned()
            };
            let description = field_text(option, "description");
            html.push_str(&format!(
                "<button class=\"onbp{}{}\" data-k=\"{index}\"><span class=\"oi\">{icon_html}</span><span class=\"ot\"><b>{}</b>{}</span></button>",
                if selected { " sel" } else { "" },
                if input.get("rich").is_some_and(truthy) {
                    " rich"
                } else {
                    ""
                },
                escape_html(&field_text(option, "text")),
                if description.is_empty() {
                    String::new()
                } else {
                    format!("<small>{}</small>", escape_html(&description))
                }
            ));
        }
        html.push_str("</div>");
    }
    if let Some(info) = input.get("info").and_then(Value::as_array) {
        html.push_str("<div class=\"onbi\">");
        for item in info {
            html.push_str(&format!(
                "<div><span>{}</span><p><b>{}</b><small>{}</small></p></div>",
                escape_html(&field_text(item, "icon")),
                escape_html(&field_text(item, "title")),
                escape_html(&field_text(item, "description"))
            ));
        }
        html.push_str("</div>");
    }
    if input.get("notification").is_some_and(truthy) {
        html.push_str(&format!(
            "<div class=\"onbn\"><p>Activa los avisos del navegador para recibir un recordatorio diario.</p><button class=\"pbtn\" data-notif>{}</button></div>",
            if field_text(input, "notificationState") == "yes" {
                "✓ ACTIVADOS"
            } else {
                "ACTIVAR RECORDATORIOS"
            }
        ));
    }
    let disabled = input.get("canContinue").is_some_and(|value| !truthy(value));
    html.push_str(&format!(
        "</div><div class=\"onbf\"><button class=\"big\"{}>CONTINUAR</button></div>",
        if disabled { " disabled" } else { "" }
    ));
    json!(html)
}

pub fn render_intro_shell(input: &Value) -> Value {
    let width = number(input.get("width")).max(1.0) as usize;
    let height = number(input.get("height")).max(1.0) as usize;
    json!(format!(
        "<div class=\"itop\"><button class=\"x\" aria-label=\"Salir\">✕</button><div class=\"idots\"></div><button class=\"ispk\" aria-label=\"Escuchar\">🔊</button></div><div class=\"iw\"><canvas width=\"{width}\" height=\"{height}\" aria-hidden=\"true\"></canvas><canvas class=\"lab\" aria-hidden=\"true\"></canvas></div><div class=\"ibox\"><small></small><h2></h2><p></p></div><div class=\"inav\"><button class=\"iback\">◀ Atrás</button><button class=\"big inext\">Siguiente ▶</button></div>"
    ))
}

pub fn render_intro_dots(input: &Value) -> Value {
    let count = number(input.get("count")).max(0.0).min(100.0) as usize;
    let index = number(input.get("index")).max(0.0) as usize;
    json!((0..count)
        .map(|step| {
            format!(
                "<i class=\"{}\"></i>",
                if step <= index { "on" } else { "" }
            )
        })
        .collect::<String>())
}

pub fn render_league_result(input: &Value) -> Value {
    let bull_html = input
        .get("bullHtml")
        .and_then(Value::as_str)
        .unwrap_or_default();
    let badge_html = input
        .get("badgeHtml")
        .and_then(Value::as_str)
        .unwrap_or_default();
    json!(format!(
        "<div class=\"ovc\"><div class=\"ovb\">{bull_html}</div><div class=\"ovbd\">{badge_html}</div><h2>{}</h2><p>{}</p><small>Nuevo ciclo de 5 días: tu XP del ciclo vuelve a 0.</small><button class=\"big\">Continuar</button></div>",
        escape_html(&field_text(input, "title")),
        escape_html(&field_text(input, "text"))
    ))
}

pub fn render_score_scene(input: &Value) -> Value {
    let previous_level = number(input.get("previousLevel"));
    let level = number(input.get("level"));
    let need = number(input.get("need"));
    let into = number(input.get("into"));
    let previous_pct = number(input.get("previousPct")).clamp(0.0, 100.0);
    let score_data = json!({"f":input.get("from").unwrap_or(&Value::Null),"t":input.get("to").unwrap_or(&Value::Null)});
    let score_data = escape_html(&score_data.to_string());
    let bull_html = input
        .get("bullHtml")
        .and_then(Value::as_str)
        .unwrap_or_default();
    json!(format!(
        "<div class=\"scs-wrap\" data-sc='{score_data}'><div class=\"scp\"><div class=\"scbull\">{bull_html}</div><svg class=\"scpl\" viewBox=\"0 0 200 60\" width=\"230\" height=\"69\" aria-hidden=\"true\"><rect x=\"14\" y=\"26\" width=\"172\" height=\"20\" fill=\"#1899d6\"/><ellipse cx=\"100\" cy=\"46\" rx=\"86\" ry=\"13\" fill=\"#1899d6\"/><ellipse cx=\"100\" cy=\"26\" rx=\"86\" ry=\"13\" fill=\"#1cb0f6\"/></svg></div><div class=\"scn\"><span class=\"crs\">{}</span><b data-n>{}</b></div><h1>{}</h1><p class=\"mu\">{}{}</p><div class=\"bar scbar\"><i data-b style=\"width:{previous_pct}%\"></i></div></div>",
        escape_html(&field_text(input, "badge")),
        escape_html(&field_text(input, "from")),
        escape_html(&field_text(input, "title")),
        if input.get("up").is_some_and(truthy) || level > previous_level {
            format!("<b class=\"y\">¡Nivel {}!</b> ", level as i64)
        } else {
            format!("Nivel {} · ", level as i64)
        },
        format!("faltan {} para el siguiente.", need - into),
    ))
}

pub fn render_score_overlay(input: &Value) -> Value {
    let scene = input
        .get("sceneHtml")
        .and_then(Value::as_str)
        .unwrap_or_default();
    json!(format!(
        "<div class=\"ovc wide\">{scene}<button class=\"big\">Continuar</button></div>"
    ))
}

pub fn render_language_picker_shell(input: &Value) -> Value {
    let placeholder = escape_html(&field_text(input, "placeholder"));
    let id = escape_html(&field_text(input, "id"));
    json!(format!(
        "<div class=\"lp-current\"><span class=\"lp-globe\" aria-hidden=\"true\">🌐</span><span class=\"lp-current-label\" data-no-translate=\"true\">{}</span><span class=\"lp-code\" data-no-translate=\"true\">{}</span></div><label class=\"lp-search-label\"><span class=\"lp-search-icon\" aria-hidden=\"true\">⌕</span><input class=\"lp-search\" type=\"search\" autocomplete=\"off\" placeholder=\"{placeholder}\" aria-label=\"{placeholder}\" role=\"combobox\" aria-expanded=\"false\" aria-controls=\"{id}-results\"></label><div class=\"lp-results\" id=\"{id}-results\" role=\"listbox\" hidden></div><small class=\"lp-count\">{} registros ISO 639-3 · no equivalen a traducciones</small>",
        escape_html(&field_text(input, "label")),
        escape_html(&field_text(input, "code")),
        escape_html(&field_text(input, "count"))
    ))
}

pub fn render_language_options(input: &Value) -> Value {
    let selected = field_text(input, "selectedCode");
    let Some(items) = input.get("items").and_then(Value::as_array) else {
        return json!("<p class=\"lp-empty\">No se encontraron idiomas.</p>");
    };
    if items.is_empty() {
        return json!("<p class=\"lp-empty\">No se encontraron idiomas.</p>");
    }
    let html = items
        .iter()
        .map(|item| {
            let code = field_text(item, "code");
            let is_selected = code == selected;
            format!(
                "<button type=\"button\" class=\"lp-option{}\" role=\"option\" aria-selected=\"{}\" data-lang=\"{}\"><span data-no-translate=\"true\" title=\"{}\">{}</span><code class=\"lp-option-code\" data-no-translate=\"true\">{}</code></button>",
                if is_selected { " selected" } else { "" },
                is_selected,
                escape_html(&code),
                escape_html(&field_text(item, "name")),
                escape_html(&field_text(item, "label")),
                escape_html(&code.to_uppercase())
            )
        })
        .collect::<String>();
    json!(html)
}

pub fn render_toast(input: &Value) -> Value {
    let icon = input
        .get("iconHtml")
        .and_then(Value::as_str)
        .unwrap_or_default();
    json!(format!(
        "<div class=\"ti\">{icon}</div><div class=\"tx\"><small>{}</small><b>{}</b><span>{}</span></div>",
        escape_html(&field_text(input, "kicker")),
        escape_html(&field_text(input, "title")),
        escape_html(&field_text(input, "text"))
    ))
}

fn render_header_course_pop(input: &Value) -> String {
    let mut html =
        String::from("<h4>PROGRAMAS EDUCATIVOS</h4><div class=\"psc\">Disponibles</div>");
    if let Some(courses) = input.get("courses").and_then(Value::as_array) {
        for course in courses {
            html.push_str(&format!(
                "<button class=\"pc{}\" data-course=\"{}\"><span class=\"crs\">{}</span><span class=\"pcmeta\"><b>{}</b><small>{} · {}</small></span><em class=\"plv\">Nivel {}</em></button>",
                if course.get("selected").is_some_and(truthy) {
                    " on"
                } else {
                    ""
                },
                escape_html(&field_text(course, "id")),
                escape_html(&field_text(course, "badge")),
                escape_html(&field_text(course, "name")),
                escape_html(&field_text(course, "level")),
                escape_html(&field_text(course, "statusLabel")),
                escape_html(&field_text(course, "scoreLevel"))
            ));
        }
    }
    html.push_str("<div class=\"psc\">En preparación</div>");
    if let Some(courses) = input.get("upcoming").and_then(Value::as_array) {
        for course in courses {
            html.push_str(&format!(
                "<div class=\"pc upcoming\" aria-disabled=\"true\"><span class=\"crs\">{}</span><span class=\"pcmeta\"><b>{}</b><small>{}</small></span><em class=\"plv\">Próximamente</em></div>",
                escape_html(&field_text(course, "badge")),
                escape_html(&field_text(course, "name")),
                escape_html(&field_text(course, "level"))
            ));
        }
    }
    html
}

fn render_header_streak_pop(input: &Value) -> String {
    let streak = number(input.get("streak")).max(0.0) as usize;
    let mut html = format!(
        "<div class=\"pbig\"><h3 class=\"y\">{streak} {} de racha</h3><p>{}</p></div><div class=\"wk7\">",
        if streak == 1 { "día" } else { "días" },
        if input.get("todayDone").is_some_and(truthy) {
            "¡Hoy ya cumpliste! Vuelve mañana para mantenerla."
        } else {
            "¡Completa una lección hoy y extiende tu racha!"
        }
    );
    if let Some(days) = input.get("days").and_then(Value::as_array) {
        for day in days {
            let on = day.get("on").is_some_and(truthy);
            html.push_str(&format!(
                "<div class=\"{}{}\"><small>{}</small><i>{}</i></div>",
                if on { "on" } else { "" },
                if day.get("now").is_some_and(truthy) {
                    " now"
                } else {
                    ""
                },
                escape_html(&field_text(day, "label")),
                if on { "✓" } else { "" }
            ));
        }
    }
    html.push_str(&format!(
        "</div><div class=\"pmini\">🧊 <b>{}</b> protectores · Mejor racha: <b>{}</b></div>",
        escape_html(&field_text(input, "protectors")),
        escape_html(&field_text(input, "bestStreak"))
    ));
    html
}

fn render_header_hp_pop(input: &Value) -> String {
    let max_hp = number(input.get("maxHp")).max(0.0).min(20.0) as usize;
    let hp = number(input.get("hp")).max(0.0).min(max_hp as f64) as usize;
    let infinite = input.get("infinite").is_some_and(truthy);
    let full = input.get("full").is_some_and(truthy);
    let mut hearts = String::new();
    for index in 0..max_hp {
        let filled = index < hp || infinite;
        hearts.push_str(&format!(
            "<span class=\"{}\">{}</span>",
            if filled { "f" } else { "e" },
            if filled { "❤️" } else { "🤍" }
        ));
    }
    let description = if infinite {
        "¡Vidas ilimitadas con tu pase Élite!".to_string()
    } else if full {
        "¡Tienes todas tus vidas!".to_string()
    } else {
        format!(
            "Todas se recargan a medianoche, en <b class=\"r\">{}</b>.",
            escape_html(&field_text(input, "timeLeft"))
        )
    };
    format!(
        "<h3 class=\"pc2\">Vidas</h3><div class=\"hr\">{hearts}</div><p class=\"pc2\">{description}</p><button class=\"po\" data-view=\"shop\"><span>💗</span>VIDAS ILIMITADAS</button><button class=\"po\" data-hp{}><span>❤️</span>RECUPERA TUS VIDAS<em>💎 {}</em></button><button class=\"po\" data-view=\"practice\"><span>🏋️</span>PRACTICA PARA GANAR VIDAS</button>",
        if input.get("canBuy").is_some_and(truthy) {
            ""
        } else {
            " disabled"
        },
        escape_html(&field_text(input, "price"))
    )
}

pub fn render_header_pop(input: &Value) -> Value {
    let html = match field_text(input, "kind").as_str() {
        "course" => render_header_course_pop(input),
        "streak" => render_header_streak_pop(input),
        "gems" => format!(
            "<div class=\"prow\"><span class=\"pico\">💎</span><div><h3>Gemas</h3><p>Tienes {} gemas</p><button class=\"plink\" data-view=\"shop\">IR A LA TIENDA</button></div></div>",
            escape_html(&field_text(input, "gems"))
        ),
        "hp" => render_header_hp_pop(input),
        _ => String::new(),
    };
    json!(html)
}

pub fn render_boot_error(input: &Value) -> Value {
    if field_text(input, "kind") == "offline" {
        return json!(
            "<div class=\"boot-error-card\"><div class=\"boot-error-icon\">📡</div><h1>Sin conexión con BiblioCode</h1><p>No pudimos verificar tu cuenta. Revisa tu conexión e inténtalo de nuevo.</p><button type=\"button\" id=\"boot-retry\">Reintentar</button></div>"
        );
    }
    json!(
        "<div class=\"boot-error-card\"><div class=\"boot-error-icon\">⚠️</div><h1>BiblioCode no pudo iniciar</h1><p>Se produjo un error al cargar un módulo. Recarga la página. Si vuelve a ocurrir, comparte el detalle técnico con soporte.</p><details><summary>Detalle técnico</summary><pre id=\"boot-error-detail\"></pre></details><button type=\"button\" id=\"boot-reload\">Recargar BiblioCode</button></div>"
    )
}



fn calendar_is_leap_year(year: i32) -> bool {
    year % 4 == 0 && (year % 100 != 0 || year % 400 == 0)
}

fn calendar_days_in_month(year: i32, month: u32) -> u32 {
    match month {
        1 | 3 | 5 | 7 | 8 | 10 | 12 => 31,
        4 | 6 | 9 | 11 => 30,
        2 if calendar_is_leap_year(year) => 29,
        2 => 28,
        _ => 30,
    }
}

fn calendar_shift_date(mut year: i32, mut month: u32, mut day: u32, offset: i32) -> (i32, u32, u32) {
    if offset < 0 {
        for _ in 0..(-offset) {
            if day > 1 {
                day -= 1;
            } else {
                if month == 1 {
                    year -= 1;
                    month = 12;
                } else {
                    month -= 1;
                }
                day = calendar_days_in_month(year, month);
            }
        }
    } else {
        for _ in 0..offset {
            if day < calendar_days_in_month(year, month) {
                day += 1;
            } else if month == 12 {
                year += 1;
                month = 1;
                day = 1;
            } else {
                month += 1;
                day = 1;
            }
        }
    }
    (year, month, day)
}

fn calendar_date_key(year: i32, month: u32, day: u32, weekday: usize) -> String {
    const WEEKDAYS: [&str; 7] = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
    const MONTHS: [&str; 12] = [
        "Jan", "Feb", "Mar", "Apr", "May", "Jun",
        "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"
    ];
    format!(
        "{} {} {} {}",
        WEEKDAYS[weekday % 7],
        MONTHS[(month.saturating_sub(1) as usize).min(11)],
        day,
        year
    )
}

/// Construye la semana local de lunes a domingo. El host entrega año/mes/día
/// locales; Rust desplaza las fechas y consulta el calendario histórico de actividad.
pub fn week_activity_days(input: &Value) -> Value {
    let year = field_number(input, "year") as i32;
    let month = (field_number(input, "month") as u32).clamp(1, 12);
    let day = field_number(input, "day").max(1.0) as u32;
    let weekday = (field_number(input, "weekday") as usize).min(6);
    let activity = input.get("activity").unwrap_or(&Value::Null);
    let labels = input.get("labels").and_then(Value::as_array);
    let (monday_year, monday_month, monday_day) =
        calendar_shift_date(year, month, day, -(weekday as i32));

    let days = (0usize..7)
        .map(|index| {
            let (date_year, date_month, date_day) = calendar_shift_date(
                monday_year,
                monday_month,
                monday_day,
                index as i32,
            );
            let key = calendar_date_key(date_year, date_month, date_day, index);
            let label = labels
                .and_then(|items| items.get(index))
                .map(js_string)
                .unwrap_or_else(|| ["L", "Ma", "Mi", "J", "V", "S", "D"][index].to_owned());
            json!({
                "d":label,
                "on":activity.get(&key).is_some_and(truthy),
                "now":index == weekday,
                "past":index < weekday,
                "date":key
            })
        })
        .collect::<Vec<_>>();
    json!(days)
}

/// Devuelve el texto y etiqueta de acierto del resumen de una lección.
pub fn lesson_summary_copy(input: &Value) -> Value {
    let accuracy = field_number(input, "accuracy");
    let perfect = accuracy >= 100.0;
    let accuracy_label = if accuracy >= 100.0 {
        "INCREÍBLE"
    } else if accuracy >= 85.0 {
        "EXCELENTE"
    } else if accuracy >= 60.0 {
        "MUY BIEN"
    } else {
        "SIGUE ASÍ"
    };
    let practice = input.get("practice").is_some_and(truthy);
    let title = if practice {
        "¡Práctica completada!"
    } else if perfect {
        "¡Lección perfecta!"
    } else {
        "¡Lección completada!"
    };
    let message = if perfect {
        "No tuviste ningún error en esta lección"
    } else if accuracy >= 80.0 {
        "Casi perfecto, ¡sigue así!"
    } else {
        "Cada práctica cuenta. ¡Vas mejorando!"
    };
    json!({
        "perfect":perfect,
        "accuracyLabel":accuracy_label,
        "title":title,
        "message":message
    })
}

/// Selecciona en orden las pantallas de cierre. El JS solo enlaza cada clave
/// con su renderizador y conserva la orquestación visual del navegador.
pub fn lesson_summary_steps(input: &Value) -> Value {
    let mut steps = vec!["result"];
    let score = input.get("score").filter(|value| truthy(value));
    if score.is_some_and(|value| {
        number(value.get("to")) > number(value.get("from"))
    }) {
        steps.push("score");
    }
    if field_number(input, "streak") > field_number(input, "streak0") {
        steps.push("streak");
    }
    if input.get("quests").is_some_and(truthy) {
        steps.push("quests");
    }
    json!(steps)
}

#[cfg(test)]
mod weekly_calendar_and_summary_tests {
    use super::{lesson_summary_copy, lesson_summary_steps, week_activity_days};
    use serde_json::json;

    #[test]
    fn builds_local_week_across_month_and_year_boundaries() {
        // 1 de enero de 2027 fue viernes: lunes de esa semana es 28-12-2026.
        let result = week_activity_days(&json!({
            "year":2027,"month":1,"day":1,"weekday":4,
            "labels":["L","Ma","Mi","J","V","S","D"],
            "activity":{
                "Mon Dec 28 2026":true,
                "Fri Jan 1 2027":true,
                "Sun Jan 3 2027":false
            }
        }));
        assert_eq!(result[0]["date"], "Mon Dec 28 2026");
        assert_eq!(result[0]["on"], true);
        assert_eq!(result[0]["past"], true);
        assert_eq!(result[4]["date"], "Fri Jan 1 2027");
        assert_eq!(result[4]["on"], true);
        assert_eq!(result[4]["now"], true);
        assert_eq!(result[4]["past"], false);
        assert_eq!(result[6]["date"], "Sun Jan 3 2027");
        assert_eq!(result[6]["now"], false);
    }

    #[test]
    fn handles_leap_day_when_building_a_week() {
        let result = week_activity_days(&json!({
            "year":2024,"month":2,"day":29,"weekday":3,
            "labels":["L","Ma","Mi","J","V","S","D"],
            "activity":{"Thu Feb 29 2024":true}
        }));
        assert_eq!(result[3]["date"], "Thu Feb 29 2024");
        assert_eq!(result[3]["on"], true);
        assert_eq!(result[4]["date"], "Fri Mar 1 2024");
    }

    #[test]
    fn selects_summary_copy_using_the_legacy_accuracy_thresholds() {
        let perfect = lesson_summary_copy(&json!({"accuracy":100,"practice":false}));
        assert_eq!(perfect["title"], "¡Lección perfecta!");
        assert_eq!(perfect["message"], "No tuviste ningún error en esta lección");
        assert_eq!(perfect["accuracyLabel"], "INCREÍBLE");

        let practice = lesson_summary_copy(&json!({"accuracy":95,"practice":true}));
        assert_eq!(practice["title"], "¡Práctica completada!");
        assert_eq!(practice["message"], "Casi perfecto, ¡sigue así!");
        assert_eq!(practice["accuracyLabel"], "EXCELENTE");

        let low = lesson_summary_copy(&json!({"accuracy":60,"practice":false}));
        assert_eq!(low["accuracyLabel"], "MUY BIEN");
        assert_eq!(low["message"], "Cada práctica cuenta. ¡Vas mejorando!");
    }

    #[test]
    fn selects_summary_screens_in_the_original_order() {
        let screens = lesson_summary_steps(&json!({
            "score":{"from":2,"to":3},
            "streak":5,"streak0":4,
            "quests":[]
        }));
        assert_eq!(screens, json!(["result","score","streak","quests"]));

        let minimal = lesson_summary_steps(&json!({
            "score":{"from":4,"to":4},
            "streak":2,"streak0":2,
            "quests":null
        }));
        assert_eq!(minimal, json!(["result"]));
    }
}


pub fn render_lesson_summary(input: &Value) -> Value {
    let html = match field_text(input, "kind").as_str() {
        "result" => {
            let mascot = input
                .get("mascotHtml")
                .and_then(Value::as_str)
                .unwrap_or_default();
            let avatar = input
                .get("avatarHtml")
                .and_then(Value::as_str)
                .unwrap_or_default();
            let mut cards = String::new();
            if let Some(metrics) = input.get("metrics").and_then(Value::as_array) {
                for metric in metrics {
                    cards.push_str(&format!(
                        "<div class=\"sc\" style=\"--c:{}\"><h4>{}</h4><div>{}</div></div>",
                        escape_html(&field_text(metric, "color")),
                        escape_html(&field_text(metric, "label")),
                        escape_html(&field_text(metric, "value"))
                    ));
                }
            }
            format!(
                "<svg class=\"scene\" viewBox=\"0 0 320 200\" width=\"320\" height=\"200\" aria-hidden=\"true\"><g stroke=\"#ffc800\" stroke-width=\"4\" stroke-linecap=\"round\"><path d=\"M250 20v14M250 56v14M226 45h14M262 45h14\"/></g><g stroke=\"#ce82ff\" stroke-width=\"3\" stroke-linecap=\"round\"><path d=\"M78 30v8M78 52v8M66 45h8M82 45h8\"/></g><rect x=\"20\" y=\"178\" width=\"280\" height=\"6\" rx=\"3\" fill=\"#37464f\"/><g class=\"mas\"><svg x=\"42\" y=\"96\" width=\"82\" height=\"75\" viewBox=\"0 0 120 110\">{mascot}</svg></g><foreignObject x=\"150\" y=\"30\" width=\"150\" height=\"150\" class=\"hero\">{avatar}</foreignObject></svg><h1>{}</h1><p class=\"mu\">{}</p><div class=\"scs\">{cards}</div>",
                escape_html(&field_text(input, "title")),
                escape_html(&field_text(input, "message"))
            )
        }
        "streak" => {
            let mascot = input
                .get("mascotHtml")
                .and_then(Value::as_str)
                .unwrap_or_default();
            let streak = number(input.get("streak")).max(0.0) as usize;
            let singular = streak == 1;
            let mut days = String::new();
            if let Some(items) = input.get("days").and_then(Value::as_array) {
                for day in items {
                    let on = day.get("on").is_some_and(truthy);
                    days.push_str(&format!(
                        "<div class=\"{}{}\"><small>{}</small><i>{}</i></div>",
                        if on { "on" } else { "" },
                        if day.get("now").is_some_and(truthy) {
                            " now"
                        } else {
                            ""
                        },
                        escape_html(&field_text(day, "label")),
                        if on { "✓" } else { "" }
                    ));
                }
            }
            format!(
                "<h1>¡Tu racha de {streak} {}{}!</h1><svg class=\"camp\" viewBox=\"0 0 320 170\" width=\"300\" height=\"160\" aria-hidden=\"true\"><rect x=\"30\" y=\"156\" width=\"260\" height=\"6\" rx=\"3\" fill=\"#37464f\"/><g class=\"cbull\"><svg x=\"40\" y=\"48\" width=\"118\" height=\"108\" viewBox=\"0 0 120 110\">{mascot}</svg></g><rect x=\"196\" y=\"132\" width=\"86\" height=\"20\" rx=\"10\" fill=\"#8a5a36\" transform=\"rotate(-8 239 142)\"/><rect x=\"190\" y=\"136\" width=\"86\" height=\"20\" rx=\"10\" fill=\"#a8703f\" transform=\"rotate(6 233 146)\"/><circle cx=\"276\" cy=\"143\" r=\"8\" fill=\"#f2c6a0\"/><circle cx=\"188\" cy=\"146\" r=\"8\" fill=\"#f2c6a0\"/><g class=\"cfl\"><path d=\"M236 138c-26-8-24-34-6-52 2 14 12 16 16 8 10 14 28 22 18 40-6 8-18 10-28 4z\" fill=\"#ff9a2e\"/><path d=\"M238 138c-12-4-12-18-2-28 2 8 8 8 10 4 6 8 14 14 8 24-4 4-10 4-16 0z\" fill=\"#ffd23f\"/></g></svg><div class=\"wk7 wkbig\">{days}</div><p class=\"mu tipb\">{}</p>",
                if singular { "día" } else { "días" },
                if singular { " empieza hoy" } else { "" },
                if singular {
                    "Tip: ¡practica mañana para no volver a cero!"
                } else {
                    "¡Sigue así! Estudia cada día para no perderla."
                }
            )
        }
        "quests" => {
            let mut rows = String::new();
            if let Some(quests) = input.get("quests").and_then(Value::as_array) {
                for quest in quests {
                    let done = quest.get("done").is_some_and(truthy);
                    let percent = number(quest.get("percent")).clamp(0.0, 100.0);
                    let chest = quest
                        .get("chestHtml")
                        .and_then(Value::as_str)
                        .unwrap_or_default();
                    rows.push_str(&format!(
                        "<div class=\"qr{}\"><span class=\"qi\">{}</span><div class=\"qb\"><div class=\"qt\">{}</div><div class=\"qbar\"><i data-w=\"{percent}\" style=\"width:0\"></i><span>{} / {}</span></div></div>{chest}</div>",
                        if done { " ok" } else { "" },
                        escape_html(&field_text(quest, "icon")),
                        escape_html(&field_text(quest, "text")),
                        escape_html(&field_text(quest, "shown")),
                        escape_html(&field_text(quest, "total"))
                    ));
                }
            }
            format!(
                "<h1 class=\"ttl\">¡Así van tus desafíos del día!</h1><div class=\"dq\">{rows}</div>"
            )
        }
        _ => String::new(),
    };
    json!(html)
}

pub fn render_exercise_widget(input: &Value) -> Value {
    let html = match field_text(input, "kind").as_str() {
        "mc" => input
            .get("options")
            .and_then(Value::as_array)
            .into_iter()
            .flatten()
            .enumerate()
            .map(|(index, option)| {
                format!(
                    "<button class=\"opt\" data-choice=\"{index}\"{}>{}</button>",
                    if option.get("translated").is_some_and(truthy) {
                        " data-no-translate=\"true\""
                    } else {
                        ""
                    },
                    escape_html(&field_text(option, "text"))
                )
            })
            .collect::<String>(),
        "type" => format!(
            "<input class=\"inp\" autocomplete=\"off\" placeholder=\"Clic para escribir · {}\" aria-label=\"Tu respuesta\">",
            escape_html(&field_text(input, "placeholder"))
        ),
        "order" => "<div class=\"slot\"></div><div class=\"chips\"></div>".to_string(),
        "slide" => "<svg viewBox=\"0 0 320 200\" width=\"100%\" role=\"img\" aria-label=\"Gráfica de x al cuadrado con recta tangente\" style=\"overflow:hidden;background:var(--card);border-radius:16px\"></svg><input type=\"range\" min=\"-3\" max=\"3\" step=\"0.25\" value=\"-2\" aria-label=\"Posición x\"><div class=\"rd\"><span>x = <span class=\"rx\"></span></span><span>pendiente = <span class=\"rm\"></span></span></div>".to_string(),
        _ => String::new(),
    };
    json!(html)
}

pub fn render_code_exercise(input: &Value) -> Value {
    let mut options =
        String::from("<option value=\"\">Elige el lenguaje que quieres aprender…</option>");
    if let Some(languages) = input.get("languages").and_then(Value::as_array) {
        for language in languages {
            options.push_str(&format!(
                "<option value=\"{}\">{}</option>",
                escape_html(&field_text(language, "id")),
                escape_html(&field_text(language, "name"))
            ));
        }
    }
    let (note, terminal) = if input.get("hasCases").is_some_and(truthy) {
        (
            "Pulsa Ejecutar y escribe en la terminal cada dato cuando se pida. En JavaScript llegan en el texto «entrada». HTML no puede leer datos.",
            "<div class=\"term\" style=\"font-family:monospace;background:#05080a;color:#9df59d;border-radius:14px;padding:12px;min-height:96px;max-height:240px;overflow:auto\"><span class=\"term-screen\" style=\"white-space:pre-wrap\"></span><input class=\"term-line\" style=\"font:inherit;color:inherit;background:none;border:0;border-bottom:1px solid #9df59d;outline:0;width:12ch;caret-color:#9df59d\" aria-label=\"Terminal: escribe un dato y pulsa Enter\" hidden></div>",
        )
    } else {
        ("", "")
    };
    json!(format!(
        "<div style=\"display:flex;flex-direction:column;gap:8px;text-align:left\" data-no-translate=\"true\"><small>{note}</small><select class=\"inp\" aria-label=\"Lenguaje que quieres aprender\">{options}</select><textarea class=\"inp\" style=\"font-family:monospace;min-height:220px;tab-size:2;white-space:pre\" spellcheck=\"false\" aria-label=\"Editor de código\"></textarea><button type=\"button\" class=\"opt\">▶ Ejecutar</button>{terminal}<pre class=\"code-output\" style=\"white-space:pre-wrap;max-height:160px;overflow:auto;margin:0\"></pre></div>"
    ))
}

fn graph_x(x: f64) -> f64 {
    10.0 + (x + 3.0) / 6.0 * 300.0
}

fn graph_y(y: f64) -> f64 {
    190.0 - y / 9.0 * 180.0
}

pub fn render_slide_graph(input: &Value) -> Value {
    let x = number(input.get("x")).clamp(-3.0, 3.0);
    let mut curve = String::new();
    for step in 0..=60 {
        let value = -3.0 + step as f64 * 0.1;
        curve.push_str(if step == 0 { "M" } else { "L" });
        curve.push_str(&format!(
            "{:.1} {:.1}",
            graph_x(value),
            graph_y(value * value)
        ));
    }
    let tangent_y = |value: f64| x * x + 2.0 * x * (value - x);
    json!(format!(
        "<path d=\"M10 {:.1}H310M{:.1} 5V195\" stroke=\"var(--line)\" stroke-width=\"2\"/><path d=\"{curve}\" fill=\"none\" stroke=\"var(--b)\" stroke-width=\"4\"/><line x1=\"{:.1}\" y1=\"{:.1}\" x2=\"{:.1}\" y2=\"{:.1}\" stroke=\"var(--r)\" stroke-width=\"3\" stroke-linecap=\"round\"/><circle cx=\"{:.1}\" cy=\"{:.1}\" r=\"8\" fill=\"var(--y)\"/>",
        graph_y(0.0),
        graph_x(0.0),
        graph_x(x - 1.6),
        graph_y(tangent_y(x - 1.6)),
        graph_x(x + 1.6),
        graph_y(tangent_y(x + 1.6)),
        graph_x(x),
        graph_y(x * x)
    ))
}


fn chart_number(value: f64) -> String {
    if value == 0.0 {
        "0".to_owned()
    } else {
        value.to_string()
    }
}

fn nice_chart_step(value: f64) -> f64 {
    let exponent = value.log10().floor();
    let magnitude = 10.0_f64.powf(exponent);
    let fraction = value / magnitude;
    let normalized = if fraction <= 1.0 {
        1.0
    } else if fraction <= 2.0 {
        2.0
    } else if fraction <= 5.0 {
        5.0
    } else {
        10.0
    };
    normalized * magnitude
}

pub fn render_xp_chart(input: &Value) -> Value {
    let labels = input
        .get("labels")
        .and_then(Value::as_array)
        .cloned()
        .unwrap_or_default();
    let series = input
        .get("series")
        .and_then(Value::as_array)
        .cloned()
        .unwrap_or_default();
    let peak = series.iter().fold(0.0_f64, |peak, item| {
        item.get("vals")
            .and_then(Value::as_array)
            .map(|values| {
                values
                    .iter()
                    .fold(peak, |current, value| js_max(current, number(Some(value))))
            })
            .unwrap_or(peak)
    });
    let step = nice_chart_step(js_max(peak, 4.0) / 4.0);
    let max = step * 4.0;
    let height = input
        .get("h")
        .map(|value| number(Some(value)))
        .unwrap_or(250.0);
    let x = |index: usize| {
        46.0 + if labels.len() < 2 {
            540.0 / 2.0
        } else {
            index as f64 * 540.0 / (labels.len() - 1) as f64
        }
    };
    let y = |value: f64| 14.0 + (height - 14.0 - 30.0) * (1.0 - value / max);

    let mut grid = String::new();
    for tick in 0..=4 {
        let value = tick as f64 * step;
        let position = y(value);
        grid.push_str(&format!(
            "<line x1=\"46\" x2=\"586\" y1=\"{}\" y2=\"{}\" style=\"stroke:var(--line)\" stroke-width=\"2\"/><text x=\"38\" y=\"{}\" text-anchor=\"end\" style=\"fill:var(--mu)\" font-size=\"12\">{}</text>",
            chart_number(position),
            chart_number(position),
            chart_number(position + 4.0),
            chart_number(value)
        ));
    }

    let mut labels_svg = String::new();
    for (index, label) in labels.iter().enumerate() {
        labels_svg.push_str(&format!(
            "<text x=\"{}\" y=\"{}\" text-anchor=\"middle\" style=\"fill:var(--tx)\" font-size=\"12\">{}</text>",
            chart_number(x(index)),
            chart_number(height - 8.0),
            escape_html(&js_string(label))
        ));
    }

    let mut lines = String::new();
    let mut aria_series = Vec::new();
    for item in &series {
        let name = item
            .get("name")
            .map(js_string)
            .unwrap_or_else(|| "undefined".to_owned());
        let safe_name = escape_html(&name);
        let color = item
            .get("color")
            .map(js_string)
            .unwrap_or_else(|| "undefined".to_owned());
        let safe_color = escape_html(&color);
        let values = item
            .get("vals")
            .and_then(Value::as_array)
            .cloned()
            .unwrap_or_default();
        let total = values
            .iter()
            .fold(0.0, |sum, value| sum + number(Some(value)));
        aria_series.push(format!("{} {} EXP", name, chart_number(total)));

        let points = values
            .iter()
            .enumerate()
            .map(|(index, value)| {
                format!(
                    "{},{}",
                    chart_number(x(index)),
                    chart_number(y(number(Some(value))))
                )
            })
            .collect::<Vec<_>>()
            .join(" ");
        lines.push_str(&format!(
            "<polyline fill=\"none\" style=\"stroke:{}\" stroke-width=\"2.5\" stroke-linejoin=\"round\" points=\"{}\"/>",
            safe_color, points
        ));
        for (index, value) in values.iter().enumerate() {
            lines.push_str(&format!(
                "<circle cx=\"{}\" cy=\"{}\" r=\"4.5\" style=\"fill:{}\"><title>{}: {} EXP</title></circle>",
                chart_number(x(index)),
                chart_number(y(number(Some(value)))),
                safe_color,
                safe_name,
                chart_number(number(Some(value)))
            ));
        }
    }

    json!(format!(
        "<svg class=\"chart\" viewBox=\"0 0 600 {}\" role=\"img\" aria-label=\"Gráfica de EXP: {}\">{}{}{}</svg>",
        chart_number(height),
        escape_html(&aria_series.join(", ")),
        grid,
        labels_svg,
        lines
    ))
}


pub fn render_xp_panel(input: &Value) -> Value {
    let periods = input.get("periods").unwrap_or(&Value::Null);
    let period_value = |key: &str| {
        periods
            .get(key)
            .map(js_string)
            .unwrap_or_else(|| "0".to_owned())
    };
    let mut cards = String::new();
    for (key, label) in [
        ("day", "EXP hoy"),
        ("month", "EXP este mes"),
        ("year", "EXP este año"),
    ] {
        let selected = input.get("gran").and_then(Value::as_str) == Some(key);
        cards.push_str(&format!(
            "<div class=\"xc{}\"><b>{}</b><small>{}</small></div>",
            if selected { " on" } else { "" },
            escape_html(&period_value(key)),
            label
        ));
    }

    let mut tabs = String::new();
    for (key, label) in [("day", "DÍA"), ("month", "MES"), ("year", "AÑO")] {
        let selected = input.get("gran").and_then(Value::as_str) == Some(key);
        tabs.push_str(&format!(
            "<button role=\"tab\" aria-selected=\"{}\" class=\"{}\" data-gran=\"{}\">{}</button>",
            if selected { "true" } else { "false" },
            if selected { "sel" } else { "" },
            key,
            label
        ));
    }

    let mut legend = String::new();
    if let Some(series) = input.get("series").and_then(Value::as_array) {
        for item in series {
            let name = item
                .get("name")
                .map(js_string)
                .unwrap_or_else(|| "undefined".to_owned());
            let color = item
                .get("color")
                .map(js_string)
                .unwrap_or_else(|| "undefined".to_owned());
            let total = item
                .get("formattedTotal")
                .map(js_string)
                .unwrap_or_else(|| "0".to_owned());
            let is_user = color == "var(--tx)";
            legend.push_str(&format!(
                "<div class=\"lg\"><span><i class=\"ld\" style=\"background:{}\"></i>{}</span><b{}>{} EXP</b></div>",
                escape_html(&color),
                escape_html(&name),
                if is_user { " class=\"mu\"" } else { "" },
                escape_html(&total)
            ));
        }
    }

    let range = input
        .get("range")
        .map(js_string)
        .unwrap_or_default();
    let chart = render_xp_chart(input)
        .as_str()
        .unwrap_or_default()
        .to_owned();
    json!(format!(
        "<div class=\"xcs\">{}</div>\n<div class=\"seg\" role=\"tablist\" aria-label=\"Periodo de EXP\">{}</div>\n<div class=\"xbox\"><small class=\"mu\">{}</small>{}{}</div>",
        cards,
        tabs,
        escape_html(&range),
        legend,
        chart
    ))
}




fn js_to_i32(value: f64) -> i32 {
    if !value.is_finite() || value == 0.0 {
        return 0;
    }
    let modulo = value.trunc().rem_euclid(4_294_967_296.0);
    if modulo >= 2_147_483_648.0 {
        (modulo - 4_294_967_296.0) as i32
    } else {
        modulo as i32
    }
}

fn pixel_rect_command(x:f64,y:f64,width:f64,height:f64,color:Value) -> Value {
    json!({
        "x":js_to_i32(x),
        "y":js_to_i32(y),
        "w":width,
        "h":height,
        "color":color
    })
}

pub fn pixel_draw(input: &Value) -> Value {
    match input.get("action").and_then(Value::as_str).unwrap_or_default() {
        "random" => {
            let index=number(input.get("i"));
            let sample=(index*127.1+311.7).sin()*43758.5453;
            json!(sample-sample.floor())
        }
        "rect" => {
            let color=input.get("color").cloned().unwrap_or(Value::Null);
            json!([pixel_rect_command(
                number(input.get("x")),
                number(input.get("y")),
                number(input.get("w")),
                number(input.get("h")),
                color
            )])
        }
        "disc" => {
            let color=input.get("color").cloned().unwrap_or(Value::Null);
            let center_x=number(input.get("cx"));
            let center_y=number(input.get("cy"));
            let radius=number(input.get("r"));
            let mut commands=Vec::new();
            let mut row=-radius;
            while row<=radius {
                let half_width=js_round((radius*radius-row*row).sqrt());
                commands.push(pixel_rect_command(
                    center_x-half_width,
                    center_y+row,
                    half_width*2.0+1.0,
                    1.0,
                    color.clone()
                ));
                row+=1.0;
            }
            Value::Array(commands)
        }
        "bands" => {
            let width=number(input.get("width"));
            let height=number(input.get("height"));
            let colors=input.get("colors").and_then(Value::as_array).cloned().unwrap_or_default();
            if colors.is_empty() { return json!([]); }
            let band_height=(height/colors.len() as f64).ceil();
            Value::Array(colors.iter().enumerate().map(|(index,color)|{
                pixel_rect_command(0.0,index as f64*band_height,width,band_height+1.0,color.clone())
            }).collect())
        }
        "sprite" => {
            let rows=input.get("rows").and_then(Value::as_array).cloned().unwrap_or_default();
            let palette=input.get("palette").unwrap_or(&Value::Null);
            let x=number(input.get("x"));
            let y=number(input.get("y"));
            let mut commands=Vec::new();
            for (row_index,row) in rows.iter().enumerate() {
                let Some(row)=row.as_str() else {continue};
                for (column_index,symbol) in row.chars().enumerate() {
                    if symbol=='.' {continue;}
                    let color=palette.get(symbol.to_string()).cloned().unwrap_or(Value::Null);
                    commands.push(pixel_rect_command(
                        x+column_index as f64,
                        y+row_index as f64,
                        1.0,
                        1.0,
                        color
                    ));
                }
            }
            Value::Array(commands)
        }
        _ => Value::Null,
    }
}


pub fn intro_geometry_plot(input: &Value) -> Value {
    let id=input.get("id").and_then(Value::as_str).unwrap_or_default();
    let mode=input.get("mode").and_then(Value::as_str).unwrap_or("known");
    let index=input.get("index").and_then(Value::as_u64).unwrap_or(0) as f64;
    let time=input.get("t").map(|value|number(Some(value))).unwrap_or(0.0);
    let steps=js_min(1.0,time*0.4+0.1)*200.0;
    let mut points=Vec::new();
    let mut i=0_u32;
    while (i as f64)<=steps && i<=200 {
        let a=(i as f64)/200.0*2.0*std::f64::consts::PI;
        let (x,y)=match mode {
            "program" => {
                let row=(((a*(index+2.0)).floor() as i64).rem_euclid(3)-1) as f64;
                (a*20.0-62.0,row*18.0)
            }
            "linear" => (a*20.0-62.0,(a-3.14)*(index*7.0-7.0)),
            _ => match id {
                "ga-intro" => (30.0*a.cos(),30.0*a.sin()),
                "ga-polar" => {
                    let r=34.0*(3.0*a).cos();
                    (r*a.cos(),r*a.sin())
                }
                "ga-vectores" => if a<3.14 {
                    (a*16.0,a*8.0)
                } else {
                    (50.0-(a-3.14)*16.0,25.0+(a-3.14)*3.0)
                },
                "ga-rectas" => (a*20.0-60.0,a*10.0-30.0),
                "ga-curvas" => (20.0*(a*4.0).cos(),a*11.0-35.0+8.0*(a*4.0).sin()),
                "ga-superficies" => (a*18.0-56.0,(a-3.14).powi(2)*7.0-25.0),
                "fi-cine" => (a*20.0-62.0,30.0-a.powi(2)*1.6),
                "fi-newton" => (a*20.0-62.0,30.0-a*11.0),
                "fi-energia" => (a*20.0-62.0,(a-3.14).powi(2)*6.0-28.0),
                "fi-momento" => (a*20.0-62.0,if a<3.14 {18.0} else {-18.0}),
                "fi-rotacion" => (32.0*a.cos(),32.0*a.sin()),
                "fi-oscila" => (a*20.0-62.0,24.0*(a*3.0).sin()),
                _ => (f64::NAN,f64::NAN)
            }
        };
        points.push(json!({"x":80.0+x,"y":45.0-y}));
        i+=1;
    }
    Value::Array(points)
}

pub fn intro_draw(input: &Value) -> Value {
    let action = input.get("action").and_then(Value::as_str).unwrap_or_default();
    match action {
        "sky" => {
            let start = input.get("a").and_then(Value::as_array);
            let end = input.get("b").and_then(Value::as_array);
            let Some(start) = start else { return json!([]); };
            let Some(end) = end else { return json!([]); };
            (0..90)
                .map(|y| {
                    let amount = y as f64 / 90.0;
                    let channel = |index: usize| -> i64 {
                        let from = start.get(index).map(|v| number(Some(v))).unwrap_or(0.0);
                        let to = end.get(index).map(|v| number(Some(v))).unwrap_or(0.0);
                        (from + (to - from) * amount) as i64
                    };
                    json!(format!("rgb({},{},{})",channel(0),channel(1),channel(2)))
                })
                .collect::<Vec<_>>()
                .into()
        }
        "land" => {
            let y0 = input.get("y0").map(|value| number(Some(value)) as i32).unwrap_or(0);
            let start = y0 >> 2;
            let end = (90_i32 >> 2) + 3;
            let default_palette = json!([[134,166,76],[124,156,68]]);
            let palette = input.get("p").filter(|value| value.is_array()).unwrap_or(&default_palette);
            let mut tiles = Vec::new();
            for d in start..end {
                for k in -11_i32..=11_i32 {
                    if ((k + d) & 1) != 0 {
                        continue;
                    }
                    let index = (((d + k) >> 1) & 1) as usize;
                    let color = palette.get(index).cloned().unwrap_or_else(|| json!([0,0,0]));
                    tiles.push(json!({
                        "x":80 + k * 8,
                        "y":d * 4 + 3,
                        "width":8,
                        "height":3,
                        "color":color
                    }));
                }
            }
            Value::Array(tiles)
        }
        _ => Value::Null,
    }
}

fn badge_palette_color(palette: &Value, key: &str) -> String {
    palette
        .get(key)
        .map(js_string)
        .map(|value| escape_html(&value))
        .unwrap_or_default()
}

fn badge_sword(palette: &Value) -> String {
    let a = badge_palette_color(palette, "a");
    let c = badge_palette_color(palette, "c");
    let e = badge_palette_color(palette, "e");
    format!(
        "<path d=\"M50 30L56 38V64H44V38Z\" fill=\"{a}\" stroke=\"{c}\" stroke-width=\"1.5\"/><rect x=\"38\" y=\"64\" width=\"24\" height=\"5\" rx=\"2\" fill=\"{e}\"/><rect x=\"47\" y=\"69\" width=\"6\" height=\"12\" fill=\"{c}\"/>"
    )
}

fn badge_wing(k: i32, palette: &Value) -> String {
    let left = 4 - k * 4;
    let control = -6 - k * 4;
    let end = -4 - k * 3;
    let lower = -2 - k * 2;
    let fill = badge_palette_color(palette, "b");
    let stroke = badge_palette_color(palette, "c");
    format!(
        "<path d=\"M14 24C{left} {upper} {control} 32 {end} {right}C{lower} {bottom} 6 74 14 {tip}Z\" fill=\"{fill}\" stroke=\"{stroke}\" stroke-width=\"3\" stroke-linejoin=\"round\"/>",
        upper = 18 - k * 4,
        right = 50 + k * 4,
        bottom = 64 + k * 4,
        tip = 76 + k * 4
    )
}

fn badge_emblem(emblem: &str, palette: &Value) -> Option<String> {
    let a = badge_palette_color(palette, "a");
    let b = badge_palette_color(palette, "b");
    let c = badge_palette_color(palette, "c");
    let d = badge_palette_color(palette, "d");
    let e = badge_palette_color(palette, "e");
    let svg = match emblem {
        "sheet" => format!(
            "<rect x=\"34\" y=\"36\" width=\"32\" height=\"42\" rx=\"2\" fill=\"{a}\"/><path d=\"M56 36h10v10z\" fill=\"{c}\"/><path d=\"M40 52h20M40 58h20M40 64h14\" stroke=\"{c}\" stroke-width=\"2\"/>"
        ),
        "brick" => format!(
            "<rect x=\"32\" y=\"52\" width=\"36\" height=\"24\" rx=\"3\" fill=\"{a}\"/><rect x=\"32\" y=\"52\" width=\"36\" height=\"6\" rx=\"3\" fill=\"{e}\"/><circle cx=\"41\" cy=\"48\" r=\"4\" fill=\"{a}\"/><circle cx=\"59\" cy=\"48\" r=\"4\" fill=\"{a}\"/><circle cx=\"41\" cy=\"48\" r=\"2\" fill=\"{e}\"/><circle cx=\"59\" cy=\"48\" r=\"2\" fill=\"{e}\"/>"
        ),
        "planks" => format!(
            "<rect x=\"30\" y=\"40\" width=\"40\" height=\"10\" fill=\"{a}\"/><rect x=\"30\" y=\"52\" width=\"40\" height=\"10\" fill=\"{b}\"/><rect x=\"30\" y=\"64\" width=\"40\" height=\"10\" fill=\"{a}\"/><path d=\"M30 51h40M30 63h40\" stroke=\"{c}\" stroke-width=\"2\"/><circle cx=\"35\" cy=\"45\" r=\"1.5\" fill=\"{c}\"/><circle cx=\"65\" cy=\"69\" r=\"1.5\" fill=\"{c}\"/>"
        ),
        "stitch" => format!(
            "<rect x=\"32\" y=\"40\" width=\"36\" height=\"36\" rx=\"8\" fill=\"{a}\"/><rect x=\"37\" y=\"45\" width=\"26\" height=\"26\" rx=\"5\" fill=\"none\" stroke=\"{e}\" stroke-width=\"2\" stroke-dasharray=\"4 3\"/>"
        ),
        "gemhex" => format!(
            "<polygon points=\"50,36 68,46 68,66 50,78 32,66 32,46\" fill=\"{a}\" stroke=\"{e}\" stroke-width=\"2\"/><polygon points=\"50,36 68,46 50,58 32,46\" fill=\"{e}\" opacity=\".7\"/><path d=\"M50 58V78\" stroke=\"{c}\" stroke-width=\"1.5\"/>"
        ),
        "gemdia" => format!(
            "<polygon points=\"32,48 40,38 60,38 68,48 50,80\" fill=\"{a}\" stroke=\"{e}\" stroke-width=\"2\"/><path d=\"M32 48H68M40 38L46 48L50 38L54 48L60 38M46 48L50 80L54 48\" stroke=\"{c}\" stroke-width=\"1.5\" fill=\"none\"/>"
        ),
        "gememe" => format!(
            "<polygon points=\"40,36 60,36 70,46 70,70 60,80 40,80 30,70 30,46\" fill=\"{a}\" stroke=\"{e}\" stroke-width=\"2\"/><polygon points=\"42,44 58,44 62,50 62,66 58,72 42,72 38,66 38,50\" fill=\"{b}\"/>"
        ),
        "coin" => format!(
            "<circle cx=\"50\" cy=\"58\" r=\"20\" fill=\"{a}\" stroke=\"{c}\" stroke-width=\"3\"/><circle cx=\"50\" cy=\"58\" r=\"13\" fill=\"none\" stroke=\"{e}\" stroke-width=\"2\"/><path d=\"M45 58h10M50 53v10\" stroke=\"{c}\" stroke-width=\"2.5\"/>"
        ),
        "sword" => badge_sword(palette),
        "swords" => format!(
            "<g transform=\"rotate(-38 50 58)\">{}</g><g transform=\"rotate(38 50 58)\">{}</g>",
            badge_sword(palette),
            badge_sword(palette)
        ),
        "star" => format!(
            "<polygon points=\"50,32 57,50 76,50 61,61 67,79 50,68 33,79 39,61 24,50 43,50\" fill=\"{a}\" stroke=\"{e}\" stroke-width=\"2\"/>"
        ),
        "helm" => format!(
            "<path d=\"M30 66C30 46 40 36 50 36S70 46 70 66V74H30Z\" fill=\"{a}\" stroke=\"{c}\" stroke-width=\"2\"/><rect x=\"36\" y=\"54\" width=\"28\" height=\"6\" fill=\"{d}\"/><path d=\"M30 50L22 40M70 50L78 40\" stroke=\"{e}\" stroke-width=\"4\" stroke-linecap=\"round\"/><path d=\"M50 36V54\" stroke=\"{c}\" stroke-width=\"3\"/>"
        ),
        "skull" => format!(
            "<path d=\"M32 58C32 44 40 36 50 36S68 44 68 58C68 64 64 66 64 70V76H36V70C36 66 32 64 32 58Z\" fill=\"{a}\"/><circle cx=\"43\" cy=\"56\" r=\"5\" fill=\"{d}\"/><circle cx=\"57\" cy=\"56\" r=\"5\" fill=\"{d}\"/><circle cx=\"43\" cy=\"56\" r=\"2.5\" fill=\"{e}\"/><circle cx=\"57\" cy=\"56\" r=\"2.5\" fill=\"{e}\"/><path d=\"M42 70V76M50 70V76M58 70V76\" stroke=\"{d}\" stroke-width=\"2\"/>"
        ),
        "crown" => format!(
            "<path d=\"M28 74L32 44L43 58L50 38L57 58L68 44L72 74Z\" fill=\"{a}\" stroke=\"{c}\" stroke-width=\"2\" stroke-linejoin=\"round\"/><rect x=\"28\" y=\"74\" width=\"44\" height=\"7\" fill=\"{e}\"/><circle cx=\"50\" cy=\"38\" r=\"3\" fill=\"{e}\"/>"
        ),
        "sun" => {
            let mut rays = String::new();
            for k in 0..8 {
                let angle = k as f64 * std::f64::consts::PI / 4.0;
                let x1 = (50.0 + angle.cos() * 17.0) as i32;
                let y1 = (58.0 + angle.sin() * 17.0) as i32;
                let x2 = (50.0 + angle.cos() * 27.0) as i32;
                let y2 = (58.0 + angle.sin() * 27.0) as i32;
                rays.push_str(&format!("<path d=\"M{x1} {y1}L{x2} {y2}\"/>"));
            }
            format!(
                "<circle cx=\"50\" cy=\"58\" r=\"12\" fill=\"{a}\" stroke=\"{e}\" stroke-width=\"2\"/><g stroke=\"{e}\" stroke-width=\"3\" stroke-linecap=\"round\">{rays}</g>"
            )
        }
        "atom" => format!(
            "<g fill=\"none\" stroke=\"{a}\" stroke-width=\"2.5\"><ellipse cx=\"50\" cy=\"58\" rx=\"24\" ry=\"9\"/><ellipse cx=\"50\" cy=\"58\" rx=\"24\" ry=\"9\" transform=\"rotate(60 50 58)\"/><ellipse cx=\"50\" cy=\"58\" rx=\"24\" ry=\"9\" transform=\"rotate(120 50 58)\"/></g><circle cx=\"50\" cy=\"58\" r=\"6\" fill=\"{e}\"/>"
        ),
        _ => return None,
    };
    Some(svg)
}

pub fn render_league_badge(input: &Value) -> Value {
    let league = input.get("league").unwrap_or(&Value::Null);
    let palette = league.get("pal").unwrap_or(&Value::Null);
    let emblem = league.get("emblem").and_then(Value::as_str).unwrap_or_default();
    let Some(emblem_svg) = badge_emblem(emblem, palette) else {
        return json!({"error":"Emblema de liga no válido."});
    };
    let index = number(input.get("index")).max(0.0) as i32;
    let league_number = index + 1;
    let wing_count = if league_number >= 14 { 3 } else if league_number >= 9 { 2 } else if league_number >= 5 { 1 } else { 0 };
    let mut wings = String::new();
    for k in 0..wing_count {
        wings.push_str(&badge_wing(wing_count - k, palette));
    }
    let mirrored_wings = if wings.is_empty() {
        String::new()
    } else {
        format!("<g>{wings}</g><g transform=\"translate(100 0) scale(-1 1)\">{wings}</g>")
    };
    let id = input.get("id").map(js_string).unwrap_or_else(|| "bd0".to_owned());
    let id = escape_html(&id);
    let name = league.get("name").map(js_string).unwrap_or_default();
    let name = escape_html(&name);
    let a = badge_palette_color(palette, "a");
    let b = badge_palette_color(palette, "b");
    let c = badge_palette_color(palette, "c");
    let d = badge_palette_color(palette, "d");
    let e = badge_palette_color(palette, "e");
    let size = input.get("size").map(|value| number(Some(value))).unwrap_or(100.0);
    let height = (size * 118.0 / 128.0) as i64;
    let aura = if league_number >= 14 {
        format!("<circle cx=\"50\" cy=\"56\" r=\"62\" fill=\"url(#{id}g)\"/>")
    } else {
        String::new()
    };
    let aura_gradient = if league_number >= 14 {
        format!("<radialGradient id=\"{id}g\"><stop offset=\"0\" stop-color=\"{e}\" stop-opacity=\".85\"/><stop offset=\"1\" stop-color=\"{e}\" stop-opacity=\"0\"/></radialGradient>")
    } else {
        String::new()
    };
    json!(format!(
        "<svg viewBox=\"-14 -4 128 118\" width=\"{}\" height=\"{}\" role=\"img\" aria-label=\"Liga {}\"><defs><linearGradient id=\"{id}\" x1=\"0\" y1=\"0\" x2=\"0\" y2=\"1\"><stop offset=\"0\" stop-color=\"{a}\"/><stop offset=\"1\" stop-color=\"{b}\"/></linearGradient>{aura_gradient}</defs>{aura}{mirrored_wings}<path d=\"M50 6L88 18V56C88 80 70 98 50 106C30 98 12 80 12 56V18Z\" fill=\"url(#{id})\" stroke=\"{c}\" stroke-width=\"4\" stroke-linejoin=\"round\"/><path d=\"M50 14L80 24V56C80 75 66 90 50 98C34 90 20 75 20 56V24Z\" fill=\"{d}\"/>{emblem_svg}</svg>",
        chart_number(size),
        height,
        name
    ))
}

fn face_eyes(difficulty: i64) -> &'static str {
    match difficulty {
        0 | 1 => "<circle cx=\"22\" cy=\"28\" r=\"5\" fill=\"#fff\"/><circle cx=\"42\" cy=\"28\" r=\"5\" fill=\"#fff\"/><circle cx=\"23\" cy=\"29\" r=\"2.6\" fill=\"#10222b\"/><circle cx=\"43\" cy=\"29\" r=\"2.6\" fill=\"#10222b\"/>",
        2 => "<path d=\"M15 25L29 29M49 25L35 29\" stroke=\"#10222b\" stroke-width=\"3\" stroke-linecap=\"round\"/><circle cx=\"23\" cy=\"32\" r=\"4.4\" fill=\"#fff\"/><circle cx=\"41\" cy=\"32\" r=\"4.4\" fill=\"#fff\"/><circle cx=\"24\" cy=\"33\" r=\"2.2\" fill=\"#10222b\"/><circle cx=\"40\" cy=\"33\" r=\"2.2\" fill=\"#10222b\"/>",
        3 => "<path d=\"M14 22L29 30M50 22L35 30\" stroke=\"#10222b\" stroke-width=\"3.5\" stroke-linecap=\"round\"/><circle cx=\"23\" cy=\"34\" r=\"4.4\" fill=\"#fff\"/><circle cx=\"41\" cy=\"34\" r=\"4.4\" fill=\"#fff\"/><circle cx=\"24\" cy=\"35\" r=\"2.4\" fill=\"#10222b\"/><circle cx=\"40\" cy=\"35\" r=\"2.4\" fill=\"#10222b\"/>",
        4 => "<path d=\"M13 21L30 31M51 21L34 31\" stroke=\"#10222b\" stroke-width=\"4\" stroke-linecap=\"round\"/><circle cx=\"23\" cy=\"35\" r=\"4.6\" fill=\"#fff\"/><circle cx=\"41\" cy=\"35\" r=\"4.6\" fill=\"#fff\"/><circle cx=\"23\" cy=\"35.5\" r=\"2\" fill=\"#d4147a\"/><circle cx=\"41\" cy=\"35.5\" r=\"2\" fill=\"#d4147a\"/>",
        _ => "<path d=\"M12 20L30 32M52 20L34 32\" stroke=\"#12051f\" stroke-width=\"4.5\" stroke-linecap=\"round\"/><path d=\"M14 36Q23 28 31 36Q23 41 14 36ZM33 36Q41 28 50 36Q41 41 33 36Z\" fill=\"#ffe14d\"/><circle cx=\"23\" cy=\"35.5\" r=\"2.4\" fill=\"#12051f\"/><circle cx=\"41\" cy=\"35.5\" r=\"2.4\" fill=\"#12051f\"/>",
    }
}

fn face_mouth(difficulty: i64) -> &'static str {
    match difficulty {
        0 => "<path d=\"M20 44Q32 56 44 44\" fill=\"none\" stroke=\"#10222b\" stroke-width=\"3.4\" stroke-linecap=\"round\"/>",
        1 => "<path d=\"M22 46Q32 52 42 46\" fill=\"none\" stroke=\"#10222b\" stroke-width=\"3.4\" stroke-linecap=\"round\"/>",
        2 => "<path d=\"M23 48H41\" stroke=\"#10222b\" stroke-width=\"3.4\" stroke-linecap=\"round\"/>",
        3 => "<path d=\"M22 51Q32 43 42 51\" fill=\"none\" stroke=\"#10222b\" stroke-width=\"3.4\" stroke-linecap=\"round\"/>",
        4 => "<path d=\"M20 52Q32 40 44 52Z\" fill=\"#10222b\"/><path d=\"M25 48L27 52L29 47.5L32 52L35 47.5L37 52L39 48\" fill=\"none\" stroke=\"#fff\" stroke-width=\"1.6\"/>",
        _ => "<path d=\"M18 50Q32 38 46 50Q32 58 18 50Z\" fill=\"#12051f\"/><path d=\"M23 46L25.5 52L28 46M36 46L38.5 52L41 46\" fill=\"#fff\" stroke=\"#fff\" stroke-width=\"1.6\" stroke-linejoin=\"round\"/>",
    }
}

pub fn render_difficulty_face(input: &Value) -> Value {
    let difficulty = number(input.get("difficulty")) as i64;
    let size = input.get("size").map(|value| number(Some(value))).unwrap_or(48.0);
    if difficulty < 0 {
        return json!(format!(
            "<svg viewBox=\"0 0 64 64\" width=\"{}\" height=\"{}\" role=\"img\" aria-label=\"Logro secreto\"><rect x=\"4\" y=\"6\" width=\"56\" height=\"52\" rx=\"16\" fill=\"#2b3a43\" stroke=\"#3b4d57\" stroke-width=\"3\"/><text x=\"32\" y=\"45\" text-anchor=\"middle\" font-size=\"34\" font-weight=\"900\" fill=\"#6f8794\" font-family=\"Nunito,sans-serif\">?</text></svg>",
            chart_number(size),
            chart_number(size)
        ));
    }
    if difficulty > 5 {
        return json!({"error":"Dificultad de logro no válida."});
    }
    let color = input.get("color").map(js_string).unwrap_or_default();
    let color = escape_html(&color);
    let name = input.get("name").map(js_string).unwrap_or_default();
    let name = escape_html(&name);
    let id = input.get("id").map(js_string).unwrap_or_else(|| "fc0".to_owned());
    let id = escape_html(&id);
    let locked = input.get("locked").is_some_and(truthy);
    let horns = if difficulty == 5 {
        format!("<path d=\"M12 18L6 2L24 12Z M52 18L58 2L40 12Z\" fill=\"#7a2bd6\" stroke=\"#12051f\" stroke-width=\"2.5\" stroke-linejoin=\"round\"/>")
    } else if difficulty == 4 {
        format!("<path d=\"M14 15L10 6L22 12Z M50 15L54 6L42 12Z\" fill=\"{color}\" stroke=\"#10222b\" stroke-width=\"2.5\" stroke-linejoin=\"round\"/>")
    } else {
        String::new()
    };
    let glow = if difficulty == 5 {
        format!("<circle cx=\"32\" cy=\"34\" r=\"31\" fill=\"url(#{id}g)\"/>")
    } else {
        String::new()
    };
    let glow_gradient = if difficulty == 5 {
        format!("<radialGradient id=\"{id}g\"><stop offset=\".6\" stop-color=\"{color}\" stop-opacity=\".55\"/><stop offset=\"1\" stop-color=\"{color}\" stop-opacity=\"0\"/></radialGradient>")
    } else {
        String::new()
    };
    json!(format!(
        "<svg viewBox=\"0 0 64 64\" width=\"{}\" height=\"{}\" role=\"img\" aria-label=\"Dificultad {}\"{}><defs><linearGradient id=\"{id}\" x1=\"0\" y1=\"0\" x2=\"0\" y2=\"1\"><stop offset=\"0\" stop-color=\"{color}\"/><stop offset=\"1\" stop-color=\"{color}\" stop-opacity=\".62\"/></linearGradient>{glow_gradient}</defs>{glow}{horns}<rect x=\"4\" y=\"8\" width=\"56\" height=\"52\" rx=\"17\" fill=\"url(#{id})\" stroke=\"#10222b\" stroke-width=\"3\"/><path d=\"M13 16Q32 8 51 16\" stroke=\"#fff\" stroke-opacity=\".35\" stroke-width=\"3\" fill=\"none\" stroke-linecap=\"round\"/>{eyes}{mouth}</svg>",
        chart_number(size),
        chart_number(size),
        name,
        if locked { " style=\"filter:grayscale(1) brightness(.62)\"" } else { "" },
        eyes = face_eyes(difficulty),
        mouth = face_mouth(difficulty)
    ))
}


fn format_es_mx_number(value: f64) -> String {
    if value.is_nan() {
        return "NaN".to_owned();
    }
    if value == f64::INFINITY {
        return "∞".to_owned();
    }
    if value == f64::NEG_INFINITY {
        return "-∞".to_owned();
    }
    let rounded = value.floor();
    let negative = rounded < 0.0;
    let digits = format!("{:.0}", rounded.abs());
    let mut grouped = String::with_capacity(digits.len() + digits.len() / 3);
    for (index, character) in digits.chars().enumerate() {
        if index > 0 && (digits.len() - index) % 3 == 0 {
            grouped.push(',');
        }
        grouped.push(character);
    }
    if negative {
        format!("-{grouped}")
    } else {
        grouped
    }
}

fn social_hue(name: &str) -> u32 {
    let sum = name.chars().fold(0_u64, |total, character| {
        let mut utf16 = [0_u16; 2];
        let first_code_unit = character.encode_utf16(&mut utf16)[0];
        total + u64::from(first_code_unit) * 17
    });
    (sum % 360) as u32
}

pub fn social_ui(input: &Value) -> Value {
    let action = input.get("action").and_then(Value::as_str).unwrap_or_default();
    match action {
        "escape" => {
            let value = input.get("value").map(js_string).unwrap_or_else(|| "undefined".to_owned());
            json!(escape_html(&value))
        }
        "format" => json!(format_es_mx_number(number(input.get("value")))),
        "hue" => {
            let name = input.get("name").map(js_string).unwrap_or_else(|| "undefined".to_owned());
            json!(social_hue(&name))
        }
        "avatar" => {
            let name = input.get("name").map(js_string).unwrap_or_else(|| "undefined".to_owned());
            let hue = social_hue(&name);
            let initial = name.chars().next().map(|value| value.to_string()).unwrap_or_else(|| "?".to_owned());
            json!(format!(
                "<span class=\"av\" style=\"background:hsl({hue} 55% 45%)\">{}</span>",
                escape_html(&initial)
            ))
        }
        "flag" => {
            let code = input.get("code").map(js_string).unwrap_or_else(|| "undefined".to_owned());
            let safe_code = escape_html(&code);
            let flag = country_flag(&json!(code));
            let flag = flag.as_str().unwrap_or_default();
            json!(format!("<i class=\"fg\" title=\"{safe_code}\">{flag}</i>"))
        }
        "who" => {
            let id = input.get("id").map(js_string).unwrap_or_else(|| "undefined".to_owned());
            let name = input.get("name").map(js_string).unwrap_or_else(|| "undefined".to_owned());
            json!(format!(
                "<button class=\"plk\" data-player=\"{}\">{}</button>",
                escape_html(&id),
                escape_html(&name)
            ))
        }
        "modal" => {
            let title = input.get("title").map(js_string).unwrap_or_else(|| "undefined".to_owned());
            let body = input.get("body").and_then(Value::as_str).unwrap_or_default();
            let label = input
                .get("label")
                .filter(|value| truthy(value))
                .map(js_string)
                .unwrap_or_else(|| title.clone());
            json!(format!(
                "<div class=\"pm\" role=\"dialog\" aria-modal=\"true\" aria-label=\"{}\"><div class=\"pmc\"><h2>{}</h2>{}</div></div>",
                escape_html(&label),
                escape_html(&title),
                body
            ))
        }
        _ => Value::Null,
    }
}

fn iso_hex(value: &str) -> Value {
    if value.len() < 7 || !value.starts_with('#') {
        return json!([null, null, null]);
    }
    let channels = [1_usize, 3, 5].map(|start| {
        value
            .get(start..start + 2)
            .and_then(|part| u8::from_str_radix(part, 16).ok())
            .map(|channel| json!(channel))
            .unwrap_or(Value::Null)
    });
    Value::Array(channels.to_vec())
}

pub fn iso_helpers(input: &Value) -> Value {
    match input.get("operation").and_then(Value::as_str).unwrap_or_default() {
        "box" => {
            let x=number(input.get("x"));
            let y=number(input.get("y"));
            let width=input.get("a").map(|value|number(Some(value)) as i32).unwrap_or(0);
            let height=number(input.get("h"));
            let color=input.get("color").unwrap_or(&Value::Null);
            let ambient=input.get("ambient").unwrap_or(&Value::Null);
            let channel=|index:usize,factor:f64| {
                let source=color.get(index).map(|v|number(Some(v))).unwrap_or(f64::NAN);
                let multiplier=ambient.get(index).map(|v|number(Some(v))).unwrap_or(f64::NAN);
                js_to_i32(source*factor*multiplier)
            };
            let css=|factor:f64|format!("rgb({},{},{})",channel(0,factor),channel(1,factor),channel(2,factor));
            let half=width>>1;
            let mut commands=Vec::new();
            if height>0.0 {
                let left_color=css(0.8);
                for index in 0..width {
                    commands.push(json!({
                        "x":x-f64::from(width)+f64::from(index),
                        "y":y-height+f64::from(index>>1),
                        "w":1.0,"h":height,"color":left_color
                    }));
                }
                let right_color=css(0.62);
                for index in 0..width {
                    commands.push(json!({
                        "x":x+f64::from(index),
                        "y":y-height+f64::from(half-((index+1)>>1)),
                        "w":1.0,"h":height,"color":right_color
                    }));
                }
            }
            let top_color=css(1.0);
            for offset in -half..=half {
                let span=width-2*offset.abs();
                commands.push(json!({
                    "x":x-f64::from(span),
                    "y":y-height+f64::from(offset),
                    "w":f64::from(2*span),
                    "h":1.0,"color":top_color
                }));
            }
            Value::Array(commands)
        },
        "random" => {
            let a = number(input.get("a"));
            let b = input.get("b").map(|value| number(Some(value))).unwrap_or(0.0);
            let value = (a * 127.1 + b * 311.7 + 7.3).sin() * 43758.5453;
            json!(value - value.floor())
        }
        "hex" => {
            let value = input.get("value").and_then(Value::as_str).unwrap_or_default();
            iso_hex(value)
        }
        "palette" => {
            let mut result = Map::new();
            if let Some(values) = input.get("value").and_then(Value::as_object) {
                for (key, color) in values {
                    let color = color.as_str().unwrap_or_default();
                    result.insert(key.clone(), iso_hex(color));
                }
            }
            Value::Object(result)
        }
        _ => Value::Null,
    }
}



pub fn game_timers(input: &Value) -> Value {
    let action=input.get("action").and_then(Value::as_str).unwrap_or_default();
    let state=input.get("state").unwrap_or(&Value::Null);
    let now=state.get("now").map(|value|number(Some(value))).unwrap_or(0.0);
    let next_id=state.get("nextId").and_then(Value::as_u64).unwrap_or(0);
    let items=state.get("items").and_then(Value::as_array).cloned().unwrap_or_default();
    match action {
        "at" => {
            let seconds=input.get("seconds").map(|value|number(Some(value))).unwrap_or(0.0);
            let id=next_id;
            let mut updated=items;
            updated.push(json!({"id":id,"t":now+seconds}));
            json!({
                "state":{"now":now,"nextId":id+1,"items":updated},
                "id":id
            })
        }
        "tick" => {
            let next_now=input.get("now").map(|value|number(Some(value))).unwrap_or(now);
            let mut due=Vec::new();
            let mut pending=Vec::new();
            for item in items {
                if item.get("t").map(|value|number(Some(value))).unwrap_or(f64::INFINITY)<=next_now {
                    due.push(item.get("id").cloned().unwrap_or(Value::Null));
                } else {
                    pending.push(item);
                }
            }
            json!({
                "state":{"now":next_now,"nextId":next_id,"items":pending},
                "due":due
            })
        }
        "clear" => json!({
            "state":{"now":now,"nextId":next_id,"items":[]}
        }),
        _ => json!({"state":{"now":now,"nextId":next_id,"items":items},"due":[]})
    }
}

fn sprite_string<'a>(input: &'a Value, key: &str, fallback: &'a str) -> &'a str {
    input.get(key).and_then(Value::as_str).unwrap_or(fallback)
}

fn sprite_number(input: &Value, key: &str, fallback: f64) -> f64 {
    input.get(key).and_then(Value::as_f64).unwrap_or(fallback)
}

fn sprite_integer(input: &Value, key: &str, fallback: i64) -> i64 {
    input.get(key).and_then(Value::as_i64).unwrap_or(fallback)
}

fn js_round(value: f64) -> f64 {
    (value + 0.5).floor()
}

fn sprite_hex_shade(color: &str, factor: f64) -> String {
    let hex = color.strip_prefix('#').unwrap_or(color);
    if hex.len() != 6 {
        return format!("rgb(NaN,NaN,NaN)");
    }
    let mut channels = Vec::with_capacity(3);
    for index in 0..3 {
        let value = i32::from_str_radix(&hex[index * 2..index * 2 + 2], 16).unwrap_or(0);
        let shaded = ((f64::from(value) * (1.0 + factor)) as i32).clamp(0, 255);
        channels.push(shaded.to_string());
    }
    format!("rgb({})", channels.join(","))
}

fn sprite_rect(
    output: &mut Vec<Value>,
    x: f64,
    y: f64,
    width: f64,
    height: f64,
    color: &str,
    origin_x: f64,
    origin_y: f64,
    direction: f64,
    scale: f64,
    tint: Option<&str>,
    alpha: f64,
) {
    let left = if direction > 0.0 {
        origin_x + x * scale
    } else {
        origin_x - (x + width) * scale
    };
    output.push(json!({
        "op":"rect",
        "x":js_round(left),
        "y":js_round(origin_y + y * scale),
        "w":js_max(1.0,js_round(width * scale)),
        "h":js_max(1.0,js_round(height * scale)),
        "color":tint.unwrap_or(color),
        "alpha":alpha
    }));
}

fn sprite_raw_rect(
    output: &mut Vec<Value>,
    x: f64,
    y: f64,
    width: f64,
    height: f64,
    color: &str,
    alpha: f64,
) {
    output.push(json!({
        "op":"rect","x":js_round(x),"y":js_round(y),
        "w":width,"h":height,"color":color,"alpha":alpha
    }));
}

fn sprite_shadow(output: &mut Vec<Value>, x: f64, y: f64, width: f64, alpha: f64) {
    let left = js_round(x - width / 2.0);
    sprite_raw_rect(output,left,y-1.0,width,2.0,"rgba(0,0,0,.28)",alpha);
    sprite_raw_rect(output,left+1.0,y-2.0,width-2.0,1.0,"rgba(0,0,0,.28)",alpha);
}

fn sprite_gradient(
    output: &mut Vec<Value>,
    center_x: f64,
    center_y: f64,
    inner_radius: f64,
    outer_radius: f64,
    x: f64,
    y: f64,
    width: f64,
    height: f64,
    first: &str,
    last: &str,
    alpha: f64,
) {
    output.push(json!({
        "op":"gradient",
        "cx":center_x,"cy":center_y,
        "r0":inner_radius,"r1":outer_radius,
        "x":x,"y":y,"w":width,"h":height,
        "first":first,"last":last,"alpha":alpha
    }));
}

fn sprite_draw_weapon(
    output: &mut Vec<Value>,
    origin_x: f64,
    origin_y: f64,
    direction: f64,
    scale: f64,
    tint: Option<&str>,
    alpha: f64,
    weapon: &Value,
    melee: bool,
    progress: f64,
) {
    let color = sprite_string(weapon,"c","undefined");
    let tip = sprite_string(weapon,"tip","undefined");
    let mut draw = |x,y,w,h,c:&str| sprite_rect(output,x,y,w,h,c,origin_x,origin_y,direction,scale,tint,alpha);
    if melee {
        if progress < 0.34 {
            draw(5.0,-21.0,1.0,10.0,color);
            draw(4.0,-24.0,3.0,3.0,tip);
        } else if progress < 0.67 {
            draw(5.0,-11.0,10.0,1.0,color);
            draw(14.0,-13.0,3.0,5.0,tip);
        } else {
            draw(7.0,-10.0,1.0,10.0,color);
            draw(6.0,-3.0,3.0,3.0,tip);
        }
    } else {
        draw(4.0,-10.0,13.0,1.0,color);
        draw(17.0,-11.0,3.0,3.0,tip);
        draw(17.0,-10.0,4.0,1.0,tip);
    }
}

fn sprite_draw_hero(input: &Value) -> Value {
    let avatar = input.get("avatar").unwrap_or(&Value::Null);
    let options = input.get("options").unwrap_or(&Value::Null);
    let x = sprite_number(input,"x",0.0);
    let y = sprite_number(input,"y",0.0);
    let direction = sprite_number(options,"dir",1.0);
    let pose = sprite_string(options,"pose","idle");
    let time = sprite_number(options,"t",0.0);
    let frame = sprite_integer(options,"fr",0);
    let flash = sprite_number(options,"flash",0.0);
    let attack = sprite_number(options,"atk",0.0);
    let melee = options.get("melee").map(truthy).unwrap_or(true);
    let air = sprite_number(options,"air",0.0);
    let style = sprite_integer(avatar,"style",0);
    let glass = sprite_integer(avatar,"glass",0);
    let accessory = sprite_integer(avatar,"acc",0);
    let skin = sprite_string(avatar,"skin","undefined");
    let hair = sprite_string(avatar,"hair","undefined");
    let shirt = sprite_string(avatar,"shirt","undefined");
    let tint = if flash > 0.0 && ((time * 18.0).floor() as i64).rem_euclid(2) == 0 {
        Some("#ff7b7b")
    } else {
        None
    };
    let jump_y = if pose == "win" {
        -(((time * 7.0).sin().abs() * 6.0) as i32) as f64
    } else {
        0.0
    };
    let bob = if pose == "walk" { frame.rem_euclid(2) as f64 } else { 0.0 };
    let y_base = y + jump_y - air;
    let alpha = 1.0;
    let mut output = Vec::new();

    if let Some(aura) = avatar.get("aura").and_then(Value::as_str).filter(|value| !value.is_empty()) {
        sprite_gradient(
            &mut output,x,y-10.0,2.0,22.0,
            x-24.0,y-34.0,48.0,48.0,
            &format!("{aura}aa"),&format!("{aura}00"),alpha
        );
    }
    let shadow_width = if jump_y != 0.0 || air > 4.0 { 8.0 } else { 10.0 };
    sprite_shadow(&mut output,x,y,shadow_width,alpha);
    let hair_top = match style { 0 => -23.0, 1 => -21.0, _ => -22.0 };
    let mut draw = |rx,ry,w,h,color:&str| {
        sprite_rect(&mut output,rx,ry,w,h,color,x,y_base,direction,1.0,tint,alpha)
    };
    if style == 2 {
        draw(-5.0,-19.0+bob,2.0,9.0,hair);
    }
    let walk_step = frame.rem_euclid(4);
    let s = if pose=="walk" { [-1.0,0.0,1.0,0.0][walk_step as usize] } else { 0.0 };
    let lift = if pose=="walk" && walk_step==0 { 1.0 } else { 0.0 };
    let lift2 = if pose=="walk" && walk_step==2 { 1.0 } else { 0.0 };
    draw(-3.0+s,-5.0,2.0,4.0-lift2,"#2b3f6b");
    draw(1.0-s,-5.0,2.0,4.0-lift,"#2b3f6b");
    draw(-3.0+s,-1.0-lift2,3.0,1.0,"#2a1e1a");
    draw(1.0-s,-1.0-lift,3.0,1.0,"#2a1e1a");
    let swing = if pose=="walk" { [1.0,0.0,-1.0,0.0][walk_step as usize] } else { 0.0 };
    if pose=="win" {
        draw(-6.0,-17.0,2.0,6.0,shirt);
        draw(-6.0,-19.0,2.0,2.0,skin);
    } else {
        draw(-6.0,-10.0+swing-bob,2.0,5.0,&sprite_hex_shade(shirt,-0.2));
    }
    draw(-4.0,-11.0-bob,8.0,6.0,shirt);
    draw(2.0,-11.0-bob,2.0,6.0,&sprite_hex_shade(shirt,-0.18));
    draw(-4.0,-6.0-bob,8.0,1.0,&sprite_hex_shade(shirt,-0.3));

    if pose=="win" {
        draw(4.0,-17.0,2.0,6.0,shirt);
        draw(4.0,-19.0,2.0,2.0,skin);
    } else if pose=="atk" && truthy(options.get("weapon").unwrap_or(&Value::Null)) {
        draw(4.0,-10.0-bob,2.0,3.0,shirt);
        draw(5.0,-8.0-bob,2.0,2.0,skin);
        let weapon = options.get("weapon").unwrap_or(&Value::Null);
        let weapon_color = sprite_string(weapon,"c","undefined");
        let weapon_tip = sprite_string(weapon,"tip","undefined");
        if melee {
            if attack < 0.34 {
                draw(5.0,-21.0,1.0,10.0,weapon_color);
                draw(4.0,-24.0,3.0,3.0,weapon_tip);
            } else if attack < 0.67 {
                draw(5.0,-11.0,10.0,1.0,weapon_color);
                draw(14.0,-13.0,3.0,5.0,weapon_tip);
            } else {
                draw(7.0,-10.0,1.0,10.0,weapon_color);
                draw(6.0,-3.0,3.0,3.0,weapon_tip);
            }
        } else {
            draw(4.0,-10.0,13.0,1.0,weapon_color);
            draw(17.0,-11.0,3.0,3.0,weapon_tip);
            draw(17.0,-10.0,4.0,1.0,weapon_tip);
        }
    } else {
        draw(4.0,-10.0-swing-bob,2.0,5.0,shirt);
        draw(4.0,-6.0-swing-bob,2.0,1.0,skin);
    }

    draw(-4.0,-19.0-bob,8.0,8.0,skin);
    draw(-4.0,-12.0-bob,8.0,1.0,&sprite_hex_shade(skin,-0.12));
    if pose=="hit" {
        draw(0.0,-16.0-bob,2.0,1.0,"#10222b");
        draw(2.0,-17.0-bob,1.0,3.0,"#10222b");
        draw(1.0,-14.0,0.0,0.0,"#10222b");
        draw(1.0,-13.0-bob,2.0,1.0,"#10222b");
    } else {
        draw(0.0,-16.0-bob,1.0,2.0,"#10222b");
        draw(2.0,-16.0-bob,1.0,2.0,"#10222b");
        draw(1.0,-13.0-bob,2.0,1.0,&sprite_hex_shade(skin,-0.35));
    }
    if glass==1 {
        draw(-1.0,-17.0-bob,5.0,2.0,"#10222b");
        draw(-4.0,-17.0-bob,3.0,1.0,"#10222b");
    } else if glass==2 {
        draw(-1.0,-17.0-bob,5.0,1.0,"#10222b");
        draw(-1.0,-15.0-bob,5.0,1.0,"#10222b");
        draw(-1.0,-17.0-bob,1.0,3.0,"#10222b");
        draw(3.0,-17.0-bob,1.0,3.0,"#10222b");
    }
    let hair_y = hair_top-bob;
    if style==0 {
        draw(-5.0,hair_y,10.0,4.0,hair);
        draw(-6.0,hair_y+1.0,1.0,2.0,hair);
        draw(5.0,hair_y+1.0,1.0,2.0,hair);
        draw(-4.0,-19.0-bob,8.0,1.0,hair);
    } else if style==1 {
        draw(-4.0,hair_y,8.0,3.0,hair);
        draw(-4.0,-18.0-bob,1.0,3.0,hair);
    } else {
        draw(-5.0,hair_y,10.0,3.0,hair);
        draw(-4.0,-19.0-bob,8.0,1.0,hair);
    }
    match accessory {
        1 => {
            draw(-3.0,hair_y-2.0,7.0,2.0,"#ffc800");
            for x_offset in [-3.0,0.0,3.0] {draw(x_offset,hair_y-4.0,1.0,2.0,"#ffc800");}
            draw(0.0,hair_y-1.0,1.0,1.0,"#ff4b4b");
        }
        2 => {
            draw(-5.0,hair_y,10.0,3.0,"#ff4b4b");
            draw(3.0,hair_y+2.0,5.0,1.0,"#c93030");
        }
        3 => {
            draw(-5.0,hair_y-1.0,10.0,5.0,"#c9ced6");
            draw(-1.0,hair_y-1.0,2.0,5.0,"#8a929e");
            draw(-5.0,hair_y+3.0,10.0,1.0,"#555c66");
        }
        4 => {
            draw(-4.0,hair_y-3.0,2.0,3.0,"#ff9ae8");
            draw(-3.0,hair_y-4.0,1.0,1.0,"#ff9ae8");
            draw(2.0,hair_y-3.0,2.0,3.0,"#ff9ae8");
            draw(3.0,hair_y-4.0,1.0,1.0,"#ff9ae8");
        }
        5 => {
            draw(-4.0,hair_y-4.0,8.0,1.0,"#ffe27a");
            draw(-5.0,hair_y-3.0,1.0,1.0,"#ffe27a");
            draw(4.0,hair_y-3.0,1.0,1.0,"#ffe27a");
        }
        6 => {
            draw(-5.0,hair_y-1.0,10.0,1.0,"#1cb0f6");
            draw(-6.0,-18.0-bob,2.0,4.0,"#1cb0f6");
            draw(4.0,-18.0-bob,2.0,4.0,"#1cb0f6");
        }
        _ => {}
    }
    Value::Array(output)
}

fn sprite_draw_enemy(input: &Value) -> Value {
    let options=input.get("options").unwrap_or(&Value::Null);
    let palette=input.get("palette").unwrap_or(&Value::Null);
    let kind=sprite_string(input,"kind","");
    let x=sprite_number(input,"x",0.0);
    let y=sprite_number(input,"y",0.0);
    let scale=sprite_number(options,"k",1.0);
    let direction=sprite_number(options,"dir",-1.0);
    let time=sprite_number(options,"t",0.0);
    let state=sprite_string(options,"state","idle");
    let progress=sprite_number(options,"p",0.0);
    let lunge=sprite_number(options,"lunge",0.0);
    let hit_flash=state=="hit" && ((time*20.0).floor() as i64).rem_euclid(2)==0;
    let tint=if hit_flash {Some("#ffffff")} else {None};
    let ask=state=="ask"||state=="hit";
    let shift=if state=="hit" {
        if ((time*30.0).floor() as i64).rem_euclid(2)==1 {1.0} else {-1.0}
    } else {0.0};
    let dead_y=if state=="dead" {progress*7.0*scale} else {0.0};
    let alpha=if state=="dead" {js_max(0.0,1.0-progress)} else {1.0};
    let draw_x=x+shift+lunge*direction;
    let draw_y=y+dead_y;
    let bob=if (time*3.0).sin()>0.0 {1.0} else {0.0};
    let mut output=Vec::new();
    let base_width=match kind {"golem"=>16.0,"beast"=>24.0,"bird"=>12.0,_=>12.0};
    sprite_shadow(&mut output,x,y,js_round(base_width*scale*0.7),alpha);
    let body=sprite_string(palette,"body","undefined");
    let dark=sprite_string(palette,"dark","undefined");
    let mut draw=|rx,ry,w,h,color:&str|sprite_rect(&mut output,rx,ry,w,h,color,draw_x,draw_y,direction,scale,tint,alpha);
    match kind {
        "golem" => {
            let eye=if ask {"#ff4b4b"} else {sprite_string(palette,"glow","undefined")};
            draw(-5.0,-3.0,4.0,3.0,dark);
            draw(1.0,-3.0,4.0,3.0,dark);
            draw(-6.0,-11.0-bob,12.0,9.0,body);
            draw(-6.0,-11.0-bob,12.0,2.0,sprite_string(palette,"light","undefined"));
            draw(-2.0,-9.0-bob,1.0,3.0,dark);
            draw(2.0,-6.0-bob,2.0,1.0,dark);
            draw(-5.0,-4.0-bob,3.0,1.0,dark);
            let up=if ask {-3.0} else {0.0};
            draw(-8.0,-10.0-bob+up,2.0,7.0,body);
            draw(6.0,-10.0-bob+up,2.0,7.0,body);
            draw(-8.0,-4.0-bob+up,2.0,2.0,dark);
            draw(6.0,-4.0-bob+up,2.0,2.0,dark);
            draw(-4.0,-16.0-bob,8.0,6.0,body);
            draw(-4.0,-16.0-bob,8.0,1.0,sprite_string(palette,"light","undefined"));
            draw(-2.0,-14.0-bob,2.0,2.0,eye);
            draw(1.0,-14.0-bob,2.0,2.0,eye);
            draw(-2.0,-11.0-bob,5.0,1.0,dark);
        }
        "beast" => {
            let open=if ask {
                if (time*9.0).sin()>0.0 {3.0} else {2.0}
            } else if (time*2.0).sin()>0.7 {1.0} else {0.0};
            let leg=if (time*5.0).sin()>0.0 {1.0} else {0.0};
            draw(-8.0,-3.0+leg,3.0,3.0-leg,dark);
            draw(-4.0,-3.0,3.0,3.0,dark);
            draw(2.0,-3.0,3.0,3.0,dark);
            draw(6.0,-3.0+leg,3.0,3.0-leg,dark);
            draw(-11.0,-8.0-bob,2.0,2.0,dark);
            draw(-9.0,-9.0-bob,17.0,7.0,body);
            draw(-9.0,-9.0-bob,17.0,1.0,&sprite_hex_shade(body,0.15));
            draw(-8.0,-4.0-bob,15.0,2.0,sprite_string(palette,"belly","undefined"));
            draw(7.0,-11.0-bob,9.0,8.0,body);
            draw(8.0,-4.0-bob+open,8.0,2.0,dark);
            draw(14.0,-4.0-bob,1.0,1.0,"#fff");
            draw(11.0,-4.0-bob,1.0,1.0,"#fff");
            draw(15.0,-10.0-bob,2.0,2.0,dark);
            draw(10.0,-9.0-bob,2.0,2.0,"#fff");
            draw(11.0,-8.0-bob,1.0,1.0,if ask {"#ff4b4b"} else {"#111"});
            let ear=sprite_number(palette,"ear",2.0);
            draw(8.0,-11.0-bob-ear,2.0,ear,dark);
            draw(11.0,-11.0-bob-ear,2.0,ear,dark);
        }
        "bird" => {
            let flap=(time*10.0).sin()>0.0;
            let head=-12.0-((time*3.0).sin()*2.0).trunc();
            draw(-4.0,head-6.0,8.0,5.0,body);
            draw(3.0,head-9.0,4.0,4.0,body);
            draw(7.0,head-8.0,3.0,2.0,sprite_string(palette,"beak","undefined"));
            draw(5.0,head-8.0,1.0,1.0,if ask {"#ff4b4b"} else {"#fff"});
            draw(-7.0,head-5.0,3.0,2.0,dark);
            if flap {
                draw(-5.0,head-12.0,7.0,4.0,dark);
                draw(-3.0,head-13.0,4.0,1.0,dark);
            } else {
                draw(-5.0,head-3.0,7.0,4.0,dark);
                draw(-3.0,head+1.0,4.0,1.0,dark);
            }
            draw(-1.0,head-1.0,1.0,3.0,sprite_string(palette,"beak","undefined"));
            draw(1.0,head-1.0,1.0,3.0,sprite_string(palette,"beak","undefined"));
        }
        _ => {}
    }
    Value::Array(output)
}

fn game_sprite_draw(input: &Value) -> Value {
    match sprite_string(input,"action","") {
        "hero" => sprite_draw_hero(input),
        "enemy" => sprite_draw_enemy(input),
        "shadow" => {
            let mut output=Vec::new();
            sprite_shadow(&mut output,sprite_number(input,"x",0.0),sprite_number(input,"y",0.0),sprite_number(input,"width",10.0),1.0);
            Value::Array(output)
        }
        "bang" => {
            let x=sprite_number(input,"x",0.0);
            let y=sprite_number(input,"y",0.0);
            let time=sprite_number(input,"t",0.0);
            if (time*12.0).sin()<0.0 {return json!([])}
            let mut output=Vec::new();
            for (rx,ry,w,h,color) in [
                (-1.0,-8.0,3.0,5.0,"#ffd23f"),
                (-1.0,-2.0,3.0,2.0,"#ffd23f"),
                (-2.0,-9.0,1.0,7.0,"#10222b"),
                (2.0,-9.0,1.0,7.0,"#10222b")
            ] {sprite_raw_rect(&mut output,x+rx,y+ry,w,h,color,1.0);}
            Value::Array(output)
        }
        "trophy" => {
            let x=sprite_number(input,"x",0.0);
            let y=sprite_number(input,"y",0.0);
            let time=sprite_number(input,"t",0.0);
            let glow=input.get("glow").map(truthy).unwrap_or(true);
            let mut output=Vec::new();
            sprite_shadow(&mut output,x,y,12.0,1.0);
            if glow {
                sprite_gradient(&mut output,x,y-12.0,1.0,20.0,x-22.0,y-34.0,44.0,44.0,"rgba(255,230,120,.75)","rgba(255,230,120,0)",1.0);
            }
            let bob=((time*3.0).sin()*1.2).trunc();
            let draw=|output:&mut Vec<Value>,rx,ry,w,h,color:&str|sprite_rect(output,rx,ry+bob,w,h,color,x,y,1.0,1.0,None,1.0);
            draw(&mut output,-4.0,-4.0,8.0,3.0,"#a8740f");
            draw(&mut output,-3.0,-4.0,6.0,1.0,"#c69a00");
            draw(&mut output,-1.0,-8.0,2.0,4.0,"#c69a00");
            draw(&mut output,-5.0,-15.0,10.0,7.0,"#ffc800");
            draw(&mut output,-5.0,-15.0,10.0,1.0,"#fff3a0");
            draw(&mut output,2.0,-14.0,3.0,6.0,"#e0a800");
            draw(&mut output,-3.0,-13.0,1.0,4.0,"#fff3a0");
            draw(&mut output,-8.0,-14.0,3.0,1.0,"#ffc800");
            draw(&mut output,-8.0,-14.0,1.0,4.0,"#ffc800");
            draw(&mut output,-8.0,-11.0,3.0,1.0,"#ffc800");
            draw(&mut output,5.0,-14.0,3.0,1.0,"#ffc800");
            draw(&mut output,7.0,-14.0,1.0,4.0,"#ffc800");
            draw(&mut output,5.0,-11.0,3.0,1.0,"#ffc800");
            if (time*6.0).sin()>0.0 {
                draw(&mut output,-1.0,-20.0,1.0,3.0,"#fff");
                draw(&mut output,-2.0,-19.0,3.0,1.0,"#fff");
            }
            Value::Array(output)
        }
        "shot" => {
            let x=sprite_number(input,"x",0.0);
            let y=sprite_number(input,"y",0.0);
            let color=sprite_string(input,"color","#fff");
            let time=sprite_number(input,"t",0.0);
            let spin=input.get("spin").map(truthy).unwrap_or(true);
            let mut output=Vec::new();
            sprite_raw_rect(&mut output,x-2.0,y-2.0,4.0,4.0,color,1.0);
            sprite_raw_rect(&mut output,x-1.0,y-1.0,1.0,1.0,"#ffffffaa",1.0);
            if spin && (time*20.0).sin()>0.0 {
                sprite_raw_rect(&mut output,x-3.0,y-1.0,1.0,2.0,color,1.0);
            }
            Value::Array(output)
        }
        "weapon" => {
            let mut output=Vec::new();
            sprite_draw_weapon(&mut output,0.0,0.0,1.0,1.0,None,1.0,input.get("weapon").unwrap_or(&Value::Null),input.get("melee").map(truthy).unwrap_or(false),sprite_number(input,"progress",0.0));
            Value::Array(output)
        }
        _ => json!([]),
    }
}

pub fn render_game_stage(input: &Value) -> Value {
    let width = input.get("width").and_then(Value::as_u64).unwrap_or(192);
    let height = input.get("height").and_then(Value::as_u64).unwrap_or(108);
    let boss_hud = if input.get("boss").and_then(Value::as_bool) == Some(true) {
        "<div class=\"bhud\"><b></b><div class=\"bbar\"><i></i></div></div>"
    } else {
        ""
    };
    json!(format!(
        "<div class=\"rtop\"><button class=\"x\" data-r=\"quit\" aria-label=\"Salir\">✕</button><div class=\"prog\"><i></i></div><span class=\"rhp\" aria-live=\"polite\"></span></div><div class=\"rst\"><canvas width=\"{width}\" height=\"{height}\" role=\"img\" aria-label=\"Escena del juego\"></canvas><div class=\"rbanner hide\"></div><div class=\"rhint\"></div>{boss_hud}</div><div class=\"rpn hide\"></div><div class=\"rctl\"></div>"
    ))
}

pub fn render_game_controls(input: &Value) -> Value {
    match input.get("kind").and_then(Value::as_str).unwrap_or("") {
        "run" => json!("<button class=\"wk\" data-k=\"l\" aria-label=\"Retroceder\">◀</button><button class=\"wk go\" data-k=\"r\" aria-label=\"Avanzar\">AVANZAR ▶</button><button class=\"wk\" data-a=\"jump\" aria-label=\"Saltar\">SALTAR ⤒</button>"),
        "boss" => {
            let melee = input
                .get("meleeName")
                .map(js_string)
                .map(|value| escape_html(&value))
                .unwrap_or_default();
            let ranged = input
                .get("rangedName")
                .map(js_string)
                .map(|value| escape_html(&value))
                .unwrap_or_default();
            json!(format!(
                "<div class=\"dpad\" aria-label=\"Mover\"><button data-k=\"u\" aria-label=\"Arriba\">▲</button><button data-k=\"l\" aria-label=\"Izquierda\">◀</button><button data-k=\"d\" aria-label=\"Abajo\">▼</button><button data-k=\"r\" aria-label=\"Derecha\">▶</button></div><div class=\"acts\"><button class=\"wb\" data-a=\"w1\"><b>1</b>{melee}</button><button class=\"wb\" data-a=\"w2\"><b>2</b>{ranged}</button><button class=\"wb\" data-a=\"jump\"><b>␣</b>Saltar</button><button class=\"atkb\" data-a=\"atk\">ATACAR</button></div>"
            ))
        }
        _ => json!(""),
    }
}

pub fn game_fx_burst(input: &Value) -> Value {
    let count = input.get("n").and_then(Value::as_u64).unwrap_or(0) as usize;
    let x = field_number(input, "x");
    let y = field_number(input, "y");
    let speed = field_number(input, "sp");
    let upward_speed = field_number(input, "up");
    let colors = input
        .get("colors")
        .and_then(Value::as_array)
        .cloned()
        .unwrap_or_default();
    let random = input
        .get("random")
        .and_then(Value::as_array)
        .cloned()
        .unwrap_or_default();

    json!((0..count)
        .map(|index| {
            let sample = |offset: usize| {
                random
                    .get(index * 4 + offset)
                    .and_then(Value::as_f64)
                    .unwrap_or(0.0)
            };
            json!({
                "x": x,
                "y": y,
                "vx": (sample(0) - 0.5) * speed * 2.0,
                "vy": -sample(1) * upward_speed - 8.0,
                "l": 0.5 + sample(2) * 0.6,
                "c": colors.get(index % colors.len().max(1)),
                "s": if sample(3) < 0.3 { 2 } else { 1 }
            })
        })
        .collect::<Vec<_>>())
}

pub fn game_fx_step(input: &Value) -> Value {
    let dt = field_number(input, "dt");
    let particles = input
        .get("particles")
        .and_then(Value::as_array)
        .into_iter()
        .flatten()
        .filter_map(|particle| {
            let life = field_number(particle, "l") - dt;
            if life <= 0.0 {
                return None;
            }
            Some(json!({
                "x": field_number(particle, "x") + field_number(particle, "vx") * dt,
                "y": field_number(particle, "y") + field_number(particle, "vy") * dt,
                "vx": field_number(particle, "vx"),
                "vy": field_number(particle, "vy") + 130.0 * dt,
                "l": life,
                "c": particle.get("c").cloned().unwrap_or(Value::Null),
                "s": particle.get("s").cloned().unwrap_or(Value::Null)
            }))
        })
        .collect::<Vec<_>>();
    json!(particles)
}










/// Aplica el retroceso e invulnerabilidad tras un golpe del jefe.
pub fn stun_boss_hero(input: &Value) -> Value {
    let mut hero = input.get("hero").cloned().unwrap_or_else(|| json!({}));
    let mode = input.get("mode").and_then(Value::as_str).unwrap_or("");
    let time = field_number(input, "t");
    let direction = field_number(input, "direction");
    let red = field_number(input, "red");
    if mode != "fight" || field_number(&hero, "inv") > 0.0 {
        return json!({"accepted":false,"hero":hero,"red":red});
    }
    if let Some(object) = hero.as_object_mut() {
        object.insert("inv".to_owned(), json!(1.1));
        object.insert("kx".to_owned(), json!(-direction * 26.0));
        object.insert("flash".to_owned(), json!(0.6));
        object.insert("pose".to_owned(), json!("hit"));
        object.insert("t0".to_owned(), json!(time));
        object.insert("until".to_owned(), json!(time + 0.5));
    }
    json!({"accepted":true,"hero":hero,"red":0.35})
}

/// Avanza la disolución del jefe y la física de caída del trofeo.


/// Resuelve una respuesta del combate contra el jefe. El bonus de daño se agenda
/// y se aplica después desde advance_boss_finish, no desde un timer JavaScript.
pub fn resolve_boss_answer(input: &Value) -> Value {
    let mut hero = input.get("hero").cloned().unwrap_or_else(|| json!({}));
    let mut boss = input.get("boss").cloned().unwrap_or_else(|| json!({}));
    let mut mode = input.get("mode").and_then(Value::as_str).unwrap_or("ask").to_owned();
    let time = field_number(input, "t");
    let good = input.get("good").is_some_and(truthy);
    let mut red = field_number(input, "red");

    if good {
        mode = "special".to_owned();
        if let Some(object) = hero.as_object_mut() {
            object.insert("pose".to_owned(), json!("atk"));
            object.insert("t0".to_owned(), json!(time));
            object.insert("until".to_owned(), json!(time + 0.5));
        }
        if let Some(object) = boss.as_object_mut() {
            object.insert("bonusAt".to_owned(), json!(time + 0.25));
        }
    } else {
        if let Some(object) = hero.as_object_mut() {
            object.insert("pose".to_owned(), json!("hit"));
            object.insert("t0".to_owned(), json!(time));
            object.insert("until".to_owned(), json!(time + 0.7));
            object.insert("flash".to_owned(), json!(0.7));
        }
        red = 0.5;
    }
    json!({"hero":hero,"boss":boss,"mode":mode,"red":red})
}

/// Avanza al siguiente reto del jefe y restablece su estado de combate.
pub fn resume_boss_round(input: &Value) -> Value {
    let mut boss = input.get("boss").cloned().unwrap_or_else(|| json!({}));
    let time = field_number(input, "t");
    let next_question = field_number(&boss, "q") + 1.0;
    if let Some(object) = boss.as_object_mut() {
        object.insert("q".to_owned(), json!(next_question));
        object.insert("st".to_owned(), json!("move"));
        object.insert("until".to_owned(), json!(time + 1.4));
    }
    let defeated = field_number(&boss, "hp") <= 0.0;
    json!({"boss":boss,"mode":"fight","defeated":defeated})
}

/// Marca el comienzo de la secuencia de derrota del jefe.
pub fn begin_boss_death(input: &Value) -> Value {
    let mut boss = input.get("boss").cloned().unwrap_or_else(|| json!({}));
    if let Some(object) = boss.as_object_mut() {
        object.insert("st".to_owned(), json!("dying"));
        object.insert("p".to_owned(), json!(0.0));
        object.insert("trophyReady".to_owned(), json!(false));
    }
    json!({"boss":boss,"mode":"dying"})
}

/// Finaliza la transición de recogida del trofeo y fija el estado de victoria.
pub fn finish_boss_win(input: &Value) -> Value {
    let mut hero = input.get("hero").cloned().unwrap_or_else(|| json!({}));
    let time = field_number(input, "t");
    if let Some(object) = hero.as_object_mut() {
        object.insert("pose".to_owned(), json!("win"));
    }
    json!({"hero":hero,"mode":"win","trophy":Value::Null,"wonAt":time})
}


pub fn advance_boss_finish(input: &Value) -> Value {
    let dt = field_number(input, "dt");
    let time = field_number(input, "t");
    let mut mode = input.get("mode").and_then(Value::as_str).unwrap_or("").to_owned();
    let hero = input.get("hero").cloned().unwrap_or_else(|| json!({}));
    let mut boss = input.get("boss").cloned().unwrap_or_else(|| json!({}));
    let mut progress = field_number(input, "bossProgress");
    let mut trophy = input.get("trophy").cloned().unwrap_or(Value::Null);
    let mut collected = false;
    let mut bonus_applied = false;
    let mut dissolved = false;
    let mut red = field_number(input, "red");

    // La bonificación queda programada en el estado del jefe y se aplica una sola vez.
    if boss.get("bonusAt").and_then(Value::as_f64).is_some_and(|at| time >= at) {
        let hp = js_max(0.0, field_number(&boss, "hp") - 5.0);
        if let Some(object) = boss.as_object_mut() {
            object.insert("hp".to_owned(), json!(hp));
            object.insert("flash".to_owned(), json!(0.4));
            object.insert("bonusAt".to_owned(), Value::Null);
        }
        bonus_applied = true;
        red = 0.0;
    }

    if mode == "dying" {
        progress = js_min(1.0, progress + dt / 1.6);
        if progress >= 1.0 && !truthy(boss.get("trophyReady").unwrap_or(&Value::Null)) {
            let arena_width = input.get("arenaWidth").map(|v| number(Some(v))).unwrap_or(192.0);
            let land = input.get("trophyLand").map(|v| number(Some(v))).unwrap_or(96.0);
            trophy = json!({"x":arena_width / 2.0,"y":-10.0,"vy":0.0,"land":land});
            mode = "loot".to_owned();
            dissolved = true;
            if let Some(object) = boss.as_object_mut() {
                object.insert("trophyReady".to_owned(), json!(true));
            }
        }
    }
    if let Some(object) = boss.as_object_mut() {
        object.insert("p".to_owned(), json!(progress));
    }

    // El trofeo aparece al finalizar la disolución; su primer paso de física
    // empieza en el siguiente frame, como en la implementación anterior.
    if mode == "loot" && !trophy.is_null() && !dissolved {
        let x = field_number(&trophy, "x");
        let mut y = field_number(&trophy, "y");
        let mut vy = field_number(&trophy, "vy");
        let land = field_number(&trophy, "land");
        vy += 140.0 * dt;
        y = js_min(land, y + vy * dt);
        if y >= land {
            vy = 0.0;
        }
        let hero_x = field_number(&hero, "x");
        let hero_y = field_number(&hero, "y");
        collected = (hero_x - x).abs() < 12.0 && (hero_y - land).abs() < 14.0;
        if let Some(object) = trophy.as_object_mut() {
            object.insert("x".to_owned(), json!(x));
            object.insert("y".to_owned(), json!(y));
            object.insert("vy".to_owned(), json!(vy));
        }
    }

    json!({
        "bossProgress":progress,"boss":boss,"mode":mode,"red":red,
        "trophy":trophy,"collected":collected,"bonusApplied":bonus_applied,"dissolved":dissolved
    })
}



#[cfg(test)]
mod boss_answer_transition_tests {
    use super::{advance_boss_finish, begin_boss_death, finish_boss_win, resolve_boss_answer, resume_boss_round};
    use serde_json::json;

    fn hero() -> serde_json::Value {
        json!({"x":90.0,"y":80.0,"pose":"walk","t0":0.0,"until":0.0,"flash":0.0})
    }
    fn boss() -> serde_json::Value {
        json!({"x":150.0,"y":80.0,"hp":40.0,"q":1,"st":"roar","p":0.0,
            "bonusAt":null,"trophyReady":false})
    }

    #[test]
    fn correct_and_wrong_boss_answers_transition_in_rust() {
        let good = resolve_boss_answer(&json!({
            "hero":hero(),"boss":boss(),"mode":"ask","t":3.0,"good":true,"red":0.2
        }));
        assert_eq!(good["mode"], "special");
        assert_eq!(good["hero"]["pose"], "atk");
        assert!((good["hero"]["until"].as_f64().unwrap() - 3.5).abs() < 1e-9);
        assert!((good["boss"]["bonusAt"].as_f64().unwrap() - 3.25).abs() < 1e-9);

        let wrong = resolve_boss_answer(&json!({
            "hero":hero(),"boss":boss(),"mode":"ask","t":3.0,"good":false,"red":0.0
        }));
        assert_eq!(wrong["mode"], "ask");
        assert_eq!(wrong["hero"]["pose"], "hit");
        assert_eq!(wrong["hero"]["flash"], 0.7);
        assert_eq!(wrong["red"], 0.5);
    }

    #[test]
    fn applies_the_scheduled_bonus_once_and_resumes_the_next_round() {
        let good = resolve_boss_answer(&json!({
            "hero":hero(),"boss":boss(),"mode":"ask","t":3.0,"good":true,"red":0.0
        }));
        let bonus = advance_boss_finish(&json!({
            "mode":"special","boss":good["boss"],"bossProgress":0.0,"trophy":null,
            "hero":good["hero"],"dt":0.0,"t":3.25,"red":0.3
        }));
        assert_eq!(bonus["bonusApplied"], true);
        assert_eq!(bonus["boss"]["hp"], 35.0);
        assert_eq!(bonus["boss"]["flash"], 0.4);
        assert_eq!(bonus["boss"]["bonusAt"], serde_json::Value::Null);
        assert_eq!(bonus["red"], 0.0);

        let resumed = resume_boss_round(&json!({"boss":bonus["boss"],"t":3.3}));
        assert_eq!(resumed["mode"], "fight");
        assert_eq!(resumed["boss"]["q"].as_f64(), Some(2.0));
        assert_eq!(resumed["boss"]["st"], "move");
        assert!((resumed["boss"]["until"].as_f64().unwrap() - 4.7).abs() < 1e-9);
    }

    #[test]
    fn death_dissolve_creates_trophy_and_win_transition_is_owned_by_rust() {
        let started = begin_boss_death(&json!({"boss":boss(),"mode":"fight"}));
        assert_eq!(started["mode"], "dying");
        assert_eq!(started["boss"]["st"], "dying");
        assert_eq!(started["boss"]["p"], 0.0);

        let dissolved = advance_boss_finish(&json!({
            "mode":"dying","boss":started["boss"],"bossProgress":0.999,
            "trophy":null,"hero":hero(),"dt":0.01,"t":5.0,"red":0.1,
            "arenaWidth":192.0,"trophyLand":96.0
        }));
        assert_eq!(dissolved["mode"], "loot");
        assert_eq!(dissolved["dissolved"], true);
        assert_eq!(dissolved["trophy"]["x"], 96.0);
        assert_eq!(dissolved["trophy"]["y"], -10.0);

        let won = finish_boss_win(&json!({"hero":hero(),"trophy":dissolved["trophy"],"t":6.0}));
        assert_eq!(won["mode"], "win");
        assert_eq!(won["hero"]["pose"], "win");
        assert_eq!(won["trophy"], serde_json::Value::Null);
        assert_eq!(won["wonAt"], 6.0);
    }
}


#[cfg(test)]
mod boss_finish_tests {
    use super::{advance_boss_finish, stun_boss_hero};
    use serde_json::json;

    #[test]
    fn applies_stun_once_and_rejects_hits_while_invulnerable_or_outside_fight() {
        let hero = json!({"inv":0.0,"kx":0.0,"flash":0.0,"pose":"walk","t0":0.0,"until":0.0});
        let stunned = stun_boss_hero(&json!({"hero":hero,"mode":"fight","t":2.0,"direction":-1.0,"red":0.0}));
        assert_eq!(stunned["accepted"], true);
        assert_eq!(stunned["hero"]["kx"].as_f64(), Some(26.0));
        assert_eq!(stunned["hero"]["inv"].as_f64(), Some(1.1));
        assert_eq!(stunned["hero"]["pose"], "hit");
        assert_eq!(stunned["red"].as_f64(), Some(0.35));

        let still_invulnerable = stun_boss_hero(&json!({
            "hero":stunned["hero"],"mode":"fight","t":2.1,"direction":1.0,"red":0.35
        }));
        assert_eq!(still_invulnerable["accepted"], false);

        let paused = stun_boss_hero(&json!({"hero":hero,"mode":"ask","t":2.0,"direction":1.0,"red":0.0}));
        assert_eq!(paused["accepted"], false);
    }

    #[test]
    fn advances_boss_dissolve_and_collectible_trophy_physics() {
        let dying = advance_boss_finish(&json!({
            "mode":"dying","bossProgress":0.5,"dt":0.8,
            "trophy":null,"hero":{"x":20.0,"y":80.0}
        }));
        assert!((dying["bossProgress"].as_f64().unwrap() - 1.0).abs() < 1e-9);

        let falling = advance_boss_finish(&json!({
            "mode":"loot","bossProgress":1.0,"dt":0.1,
            "trophy":{"x":96.0,"y":-10.0,"vy":0.0,"land":96.0},
            "hero":{"x":96.0,"y":80.0}
        }));
        assert!((falling["trophy"]["y"].as_f64().unwrap() - (-8.6)).abs() < 1e-9);
        assert_eq!(falling["collected"], false);

        let collected = advance_boss_finish(&json!({
            "mode":"loot","bossProgress":1.0,"dt":0.0,
            "trophy":{"x":96.0,"y":96.0,"vy":0.0,"land":96.0},
            "hero":{"x":96.0,"y":96.0}
        }));
        assert_eq!(collected["collected"], true);
    }
}


/// Resuelve el inicio de ataques, el contacto cuerpo a cuerpo y los proyectiles
/// del héroe. La interfaz solo presenta los eventos que devuelve esta transición.
pub fn advance_boss_combat(input: &Value) -> Value {
    let mut hero = input.get("hero").cloned().unwrap_or_else(|| json!({}));
    let mut boss = input.get("boss").cloned().unwrap_or_else(|| json!({}));
    let mut mode = input.get("mode").and_then(Value::as_str).unwrap_or("intro").to_owned();
    let weapon = input.get("weapon").and_then(Value::as_str).unwrap_or("melee");
    let time = field_number(input, "t");
    let dt = field_number(input, "dt");
    let arena_width = input.get("arenaWidth").map(|v| number(Some(v))).unwrap_or(192.0);
    let boss_width = field_number(input, "bossWidth");
    let mut hits = Vec::new();
    let mut ask = false;
    let mut defeated = false;
    let mut attack_started = false;
    let mut ranged_fired = false;

    let x = field_number(&hero, "x");
    let y = field_number(&hero, "y");
    let dir = field_number(&hero, "dir");
    let mut pose = hero.get("pose").and_then(Value::as_str).unwrap_or("idle").to_owned();
    let mut until = field_number(&hero, "until");
    let mut t0 = field_number(&hero, "t0");
    let mut hit_registered = truthy(hero.get("hit").unwrap_or(&Value::Null));
    let mut cooldown = field_number(&hero, "cd");
    let mut hero_shots = hero.get("shots").and_then(Value::as_array).cloned().unwrap_or_default();

    if mode == "fight"
        && (input.get("attackRequested").is_some_and(truthy)
            || input.get("held").is_some_and(truthy))
        && cooldown <= time
    {
        if weapon == "melee" {
            cooldown = time + 0.45;
            pose = "atk".to_owned();
            t0 = time;
            until = time + 0.3;
            hit_registered = false;
        } else {
            cooldown = time + 0.55;
            pose = "atk".to_owned();
            t0 = time;
            until = time + 0.22;
            hero_shots.push(json!({
                "x":x + dir * 16.0,"y":y - 10.0,"vx":dir * 170.0,"ly":y
            }));
            ranged_fired = true;
        }
        attack_started = true;
    }

    let boss_x = field_number(&boss, "x");
    let boss_y = field_number(&boss, "y");
    let mut boss_hp = field_number(&boss, "hp");
    let threshold = input.get("questionThreshold").and_then(Value::as_f64);
    let boss_state = boss.get("st").and_then(Value::as_str).unwrap_or("");
    let boss_x0 = boss_x - boss_width / 2.0;
    let boss_x1 = boss_x + boss_width / 2.0;

    if mode == "fight"
        && weapon == "melee"
        && pose == "atk"
        && !hit_registered
        && field_number(&hero, "atk") > 0.4
    {
        hit_registered = true;
        let fx0 = x + dir * 3.0;
        let fx1 = x + dir * 22.0;
        let left = js_min(fx0, fx1);
        let right = js_max(fx0, fx1);
        if right > boss_x0 && left < boss_x1 && (y - boss_y).abs() < 15.0 && boss_state != "dying" {
            let hit_x = x + dir * 18.0;
            let hit_y = y - 14.0;
            boss_hp = js_max(0.0, boss_hp - 7.0);
            hits.push(json!({"x":hit_x,"y":hit_y,"damage":7.0}));
            if let Some(threshold) = threshold {
                if boss_hp <= threshold {
                    boss_hp = threshold;
                    mode = "ask".to_owned();
                    ask = true;
                } else if boss_hp <= 0.0 {
                    mode = "dying".to_owned();
                    defeated = true;
                }
            } else if boss_hp <= 0.0 {
                mode = "dying".to_owned();
                defeated = true;
            }
        }
    }

    let should_filter = mode == "fight" || mode == "ask" || mode == "dying";
    let mut remaining = Vec::with_capacity(hero_shots.len());
    let mut current_mode = mode.clone();
    for mut shot in hero_shots {
        let shot_x = field_number(&shot, "x") + field_number(&shot, "vx") * dt;
        let shot_y = field_number(&shot, "y");
        if let Some(object) = shot.as_object_mut() {
            object.insert("x".to_owned(), json!(shot_x));
        }
        if current_mode == "fight"
            && shot_x > boss_x0
            && shot_x < boss_x1
            && (field_number(&shot, "ly") - boss_y).abs() < 15.0
        {
            boss_hp = js_max(0.0, boss_hp - 4.0);
            hits.push(json!({"x":shot_x,"y":shot_y,"damage":4.0}));
            if let Some(threshold) = threshold {
                if boss_hp <= threshold {
                    boss_hp = threshold;
                    current_mode = "ask".to_owned();
                    ask = true;
                } else if boss_hp <= 0.0 {
                    current_mode = "dying".to_owned();
                    defeated = true;
                }
            } else if boss_hp <= 0.0 {
                current_mode = "dying".to_owned();
                defeated = true;
            }
            continue;
        }
        if !should_filter || (shot_x > -6.0 && shot_x < arena_width + 6.0) {
            remaining.push(shot);
        }
    }
    mode = current_mode;

    if let Some(object) = hero.as_object_mut() {
        object.insert("pose".to_owned(), json!(pose));
        object.insert("until".to_owned(), json!(until));
        object.insert("t0".to_owned(), json!(t0));
        object.insert("hit".to_owned(), json!(hit_registered));
        object.insert("cd".to_owned(), json!(cooldown));
        object.insert("shots".to_owned(), json!(remaining));
    }
    if !hits.is_empty() {
        if let Some(object) = boss.as_object_mut() {
            object.insert("hp".to_owned(), json!(boss_hp));
            object.insert("flash".to_owned(), json!(0.14));
            if defeated {
                object.insert("st".to_owned(), json!("dying"));
                object.insert("p".to_owned(), json!(0.0));
            }
        }
    }

    json!({
        "hero":hero,"boss":boss,"mode":mode,"hits":hits,"ask":ask,
        "defeated":defeated,"attackStarted":attack_started,"rangedFired":ranged_fired
    })
}

#[cfg(test)]
mod boss_combat_tests {
    use super::advance_boss_combat;
    use serde_json::json;

    fn hero() -> serde_json::Value {
        json!({"x":100.0,"y":80.0,"dir":1.0,"pose":"idle","until":0.0,
            "t0":0.0,"atk":0.0,"hit":false,"cd":0.0,"shots":[]})
    }

    fn boss() -> serde_json::Value {
        json!({"x":130.0,"y":80.0,"hp":100.0,"st":"move","flash":0.0,"q":0,"shots":[]})
    }

    fn input(hero: serde_json::Value, boss: serde_json::Value, weapon: &str) -> serde_json::Value {
        json!({"hero":hero,"boss":boss,"mode":"fight","weapon":weapon,"t":1.0,"dt":0.1,
            "arenaWidth":192.0,"bossWidth":30.0,"attackRequested":true,"held":false,
            "questionThreshold":80.0})
    }

    #[test]
    fn starts_melee_and_ranged_attacks_with_their_cooldowns() {
        let melee = advance_boss_combat(&input(hero(), boss(), "melee"));
        assert_eq!(melee["attackStarted"], true);
        assert_eq!(melee["hero"]["pose"], "atk");
        assert!((melee["hero"]["cd"].as_f64().unwrap() - 1.45).abs() < 1e-9);
        let mut ranged_input = input(hero(), boss(), "ranged");
        ranged_input["boss"]["x"] = json!(170.0);
        let ranged = advance_boss_combat(&ranged_input);
        assert_eq!(ranged["rangedFired"], true);
        assert_eq!(ranged["hero"]["shots"].as_array().unwrap().len(), 1);
        assert!((ranged["hero"]["shots"][0]["x"].as_f64().unwrap() - 133.0).abs() < 1e-9);
    }

    #[test]
    fn melee_contact_applies_damage_and_requests_the_next_question_threshold() {
        let mut state = hero();
        state["pose"] = json!("atk");
        state["atk"] = json!(0.5);
        state["hit"] = json!(false);
        let mut target = boss();
        target["x"] = json!(120.0);
        target["hp"] = json!(85.0);
        let mut data = input(state, target, "melee");
        data["attackRequested"] = json!(false);
        data["questionThreshold"] = json!(80.0);
        let result = advance_boss_combat(&data);
        assert_eq!(result["ask"], true);
        assert_eq!(result["mode"], "ask");
        assert_eq!(result["boss"]["hp"].as_f64(), Some(80.0));
        assert_eq!(result["hits"].as_array().unwrap().len(), 1);
    }

    #[test]
    fn ranged_projectile_hit_damages_the_boss_once_and_removes_the_shot() {
        let mut state = hero();
        state["shots"] = json!([{"x":110.0,"y":70.0,"vx":170.0,"ly":80.0}]);
        let result = advance_boss_combat(&input(state, boss(), "melee"));
        assert_eq!(result["boss"]["hp"].as_f64(), Some(96.0));
        assert_eq!(result["hits"].as_array().unwrap().len(), 1);
        assert_eq!(result["hero"]["shots"].as_array().unwrap().len(), 0);
    }
}


/// IA determinista por entrada del jefe: movimiento, fases de ataque y proyectiles.
/// Los únicos valores aleatorios se reciben desde el adaptador para no usar RNG del navegador aquí.
pub fn advance_boss_ai(input: &Value) -> Value {
    let mut boss = input.get("boss").cloned().unwrap_or_else(|| json!({}));
    let hero = input.get("hero").cloned().unwrap_or_else(|| json!({}));
    let dt = field_number(input, "dt");
    let time = field_number(input, "t");
    let hero_x = field_number(&hero, "x");
    let hero_y = field_number(&hero, "y");
    let hero_jump = field_number(&hero, "jz");
    let mut hero_inv = field_number(&hero, "inv");
    let width = field_number(input, "bossWidth");
    let height = field_number(input, "bossHeight");
    let arena_width = input.get("arenaWidth").map(|v| number(Some(v))).unwrap_or(192.0);
    let x_max = input.get("xMax").map(|v| number(Some(v))).unwrap_or(arena_width - 12.0);
    let top = field_number(input, "top");
    let bottom = field_number(input, "bottom");
    let random_aim = field_number(input, "randomAim");
    let random_rest = field_number(input, "randomRest");

    let mut x = field_number(&boss, "x");
    let mut y = field_number(&boss, "y");
    let mut state = boss.get("st").and_then(Value::as_str).unwrap_or("move").to_owned();
    let mut until = field_number(&boss, "until");
    let mut target_x = field_number(&boss, "tx");
    let mut target_y = field_number(&boss, "ty");
    let mut dir = field_number(&boss, "dir");
    let flash = js_max(0.0, field_number(&boss, "flash") - dt);
    let mut lunge = js_max(0.0, field_number(&boss, "lunge") - dt * 40.0);
    let mut shots = boss.get("shots").and_then(Value::as_array).cloned().unwrap_or_default();
    let mut shot_count = boss.get("k").and_then(Value::as_i64).unwrap_or(0);
    let mut stun_dir: Option<f64> = None;

    if state == "move" {
        let tx = clamp(hero_x + 70.0, 40.0, x_max - width / 2.0 + 6.0);
        let ty = clamp(hero_y, top + 6.0, bottom - 2.0);
        let dx = tx - x;
        let dy = ty - y;
        x += dx.signum() * js_min(dx.abs(), 26.0 * dt);
        y += dy.signum() * js_min(dy.abs(), 22.0 * dt);
        dir = if hero_x < x { -1.0 } else { 1.0 };
        if time >= until {
            let far = (hero_x - x).abs() > 58.0;
            state = if far || random_aim < 0.45 { "aim" } else { "tele" }.to_owned();
            until = time + if state == "aim" { 0.8 } else { 0.75 };
            target_x = hero_x;
            target_y = hero_y;
        }
    } else if state == "aim" {
        if time >= until {
            state = "shoot".to_owned();
            shot_count = 0;
            until = time + 0.18;
        }
    } else if state == "shoot" {
        if time >= until {
            let shot_dir = if hero_x < x { -1.0 } else { 1.0 };
            let sx = x + shot_dir * width / 2.0;
            let sy = y - height * 0.4;
            let travel = js_max(0.25, (hero_x - sx).abs() / 86.0);
            shots.push(json!({
                "x":sx,"y":sy,"vx":shot_dir * 86.0,
                "vy":((hero_y - 11.0) - sy) / travel
            }));
            until = time + 0.28;
            shot_count += 1;
            if shot_count >= 3 {
                state = "rest".to_owned();
                until = time + 0.9;
            }
        }
    } else if state == "tele" {
        if time >= until {
            state = "dash".to_owned();
            until = time + 0.5;
        }
    } else if state == "dash" {
        let dx = target_x - x;
        let dy = target_y - y;
        x += dx.signum() * js_min(dx.abs(), 150.0 * dt);
        y += dy.signum() * js_min(dy.abs(), 90.0 * dt);
        if time >= until {
            state = "rest".to_owned();
            until = time + 0.9;
        }
        if (hero_x - x).abs() < width / 2.0 + 9.0
            && (hero_y - y).abs() < 15.0
            && hero_jump < 7.0
        {
            stun_dir = Some(if hero_x < x { -1.0 } else { 1.0 });
            hero_inv = 1.1;
        }
    } else if state == "rest" {
        if time >= until {
            state = "move".to_owned();
            until = time + 1.3 + random_rest * 0.9;
        }
    }

    x = clamp(x, 40.0, x_max);
    y = clamp(y, top + 6.0, bottom);

    let mut remaining_shots = Vec::with_capacity(shots.len());
    for mut shot in shots {
        let sx = field_number(&shot, "x") + field_number(&shot, "vx") * dt;
        let sy = field_number(&shot, "y") + field_number(&shot, "vy") * dt;
        if let Some(object) = shot.as_object_mut() {
            object.insert("x".to_owned(), json!(sx));
            object.insert("y".to_owned(), json!(sy));
        }
        if hero_inv <= 0.0
            && (sx - hero_x).abs() < 6.0
            && (sy - (hero_y - 11.0)).abs() < 10.0
            && hero_jump < 7.0
        {
            let shot_velocity = field_number(&shot, "vx");
            stun_dir = Some(if shot_velocity == 0.0 {
                -1.0
            } else {
                shot_velocity.signum()
            });
            hero_inv = 1.1;
            continue;
        }
        if sx > -6.0 && sx < arena_width + 6.0 {
            remaining_shots.push(shot);
        }
    }

    if let Some(object) = boss.as_object_mut() {
        object.insert("x".to_owned(), json!(x));
        object.insert("y".to_owned(), json!(y));
        object.insert("st".to_owned(), json!(state));
        object.insert("until".to_owned(), json!(until));
        object.insert("tx".to_owned(), json!(target_x));
        object.insert("ty".to_owned(), json!(target_y));
        object.insert("dir".to_owned(), json!(dir));
        object.insert("flash".to_owned(), json!(flash));
        object.insert("lunge".to_owned(), json!(lunge));
        object.insert("shots".to_owned(), json!(remaining_shots));
        object.insert("k".to_owned(), json!(shot_count));
    }

    json!({"boss":boss,"stunDir":stun_dir})
}

#[cfg(test)]
mod boss_ai_tests {
    use super::advance_boss_ai;
    use serde_json::json;

    fn boss(state: &str) -> serde_json::Value {
        json!({"x":200.0,"y":80.0,"st":state,"until":2.0,"dir":-1.0,
            "flash":0.2,"lunge":1.0,"shots":[],"k":0,"tx":100.0,"ty":80.0})
    }

    fn hero(x: f64, y: f64) -> serde_json::Value {
        json!({"x":x,"y":y,"jz":0.0,"inv":0.0})
    }

    fn arena(boss_state: serde_json::Value, hero_state: serde_json::Value) -> serde_json::Value {
        json!({
            "boss":boss_state,"hero":hero_state,"dt":0.1,"t":1.0,
            "bossWidth":40.0,"bossHeight":30.0,"arenaWidth":192.0,"xMax":180.0,
            "top":64.0,"bottom":102.0,"randomAim":0.2,"randomRest":0.5
        })
    }

    #[test]
    fn moves_and_faces_the_hero_during_the_move_phase() {
        let result = advance_boss_ai(&arena(boss("move"), hero(100.0, 90.0)));
        // El jefe se limita al borde derecho tras desplazarse.
        assert_eq!(result["boss"]["x"].as_f64(), Some(180.0));
        assert!((result["boss"]["y"].as_f64().unwrap() - 82.2).abs() < 1e-9);
        assert_eq!(result["boss"]["dir"].as_f64(), Some(-1.0));
        assert!((result["boss"]["flash"].as_f64().unwrap() - 0.1).abs() < 1e-9);
    }

    #[test]
    fn changes_move_phase_to_aim_or_telegraph_and_preserves_target() {
        let mut input = arena(boss("move"), hero(150.0, 88.0));
        input["boss"]["x"] = json!(190.0);
        input["boss"]["until"] = json!(0.5);
        let result = advance_boss_ai(&input);
        assert_eq!(result["boss"]["st"], "aim");
        assert_eq!(result["boss"]["tx"].as_f64(), Some(150.0));
        assert_eq!(result["boss"]["ty"].as_f64(), Some(88.0));
        assert!((result["boss"]["until"].as_f64().unwrap() - 1.8).abs() < 1e-9);
    }

    #[test]
    fn emits_three_projectiles_over_the_shoot_phase() {
        let mut input = arena(boss("shoot"), hero(100.0, 80.0));
        input["boss"]["until"] = json!(0.5);
        input["boss"]["k"] = json!(2);
        let result = advance_boss_ai(&input);
        assert_eq!(result["boss"]["st"], "rest");
        assert_eq!(result["boss"]["shots"].as_array().unwrap().len(), 1);
        assert_eq!(result["boss"]["k"].as_i64(), Some(3));
        assert!((result["boss"]["shots"][0]["vx"].as_f64().unwrap() + 86.0).abs() < 1e-9);
    }

    #[test]
    fn detects_dash_and_projectile_hits_without_mutating_the_browser_state() {
        let mut dash = arena(boss("dash"), hero(200.0, 80.0));
        dash["boss"]["x"] = json!(200.0);
        dash["boss"]["tx"] = json!(200.0);
        dash["boss"]["until"] = json!(3.0);
        let dash_hit = advance_boss_ai(&dash);
        assert_eq!(dash_hit["stunDir"].as_f64(), Some(1.0));

        let mut projectile = arena(boss("rest"), hero(80.0, 80.0));
        projectile["boss"]["x"] = json!(150.0);
        projectile["boss"]["shots"] = json!([{"x":80.0,"y":69.0,"vx":0.0,"vy":0.0}]);
        let shot_hit = advance_boss_ai(&projectile);
        assert_eq!(shot_hit["stunDir"].as_f64(), Some(-1.0));
        assert_eq!(shot_hit["boss"]["shots"].as_array().unwrap().len(), 0);
    }
}


/// Avanza la física del héroe en la arena del jefe. La entrada del usuario se
/// muestrea en JavaScript; el estado, movimiento, colisiones y salto se calculan aquí.
pub fn advance_boss_hero(input: &Value) -> Value {
    let dt = field_number(input, "dt");
    let time = field_number(input, "t");
    let mode = input.get("mode").and_then(Value::as_str).unwrap_or("intro");
    let weapon = input.get("weapon").and_then(Value::as_str).unwrap_or("melee");
    let mut hero = input.get("hero").cloned().unwrap_or_else(|| json!({}));

    let min_x = input.get("minX").map(|v| number(Some(v))).unwrap_or(12.0);
    let max_x = input.get("maxX").map(|v| number(Some(v))).unwrap_or(180.0);
    let top = input.get("top").map(|v| number(Some(v))).unwrap_or(64.0);
    let bottom = input.get("bottom").map(|v| number(Some(v))).unwrap_or(102.0);

    let mut x = field_number(&hero, "x");
    let mut y = field_number(&hero, "y");
    let mut dir = field_number(&hero, "dir");
    let mut ft = field_number(&hero, "ft");
    let mut fr = field_number(&hero, "fr");
    let mut pose = hero.get("pose").and_then(Value::as_str).unwrap_or("idle").to_owned();
    let mut until = field_number(&hero, "until");
    let t0 = field_number(&hero, "t0");
    let mut flash = field_number(&hero, "flash");
    let mut inv = field_number(&hero, "inv");
    let mut atk = field_number(&hero, "atk");
    let mut jz = field_number(&hero, "jz");
    let mut jv = field_number(&hero, "jv");
    let mut kx = field_number(&hero, "kx");
    let mut red = field_number(input, "red");
    let mut jumped = false;
    let mut landed = false;
    let mut moved = false;

    if jz > 0.0 {
        jv -= 260.0 * dt;
        jz += jv * dt;
        if jz <= 0.0 {
            jz = 0.0;
            jv = 0.0;
            landed = true;
        }
    }
    if input.get("jump").is_some_and(truthy)
        && jz <= 0.0
        && !matches!(mode, "win" | "dying" | "dead")
    {
        jv = 92.0;
        jz = 0.01;
        jumped = true;
    }

    flash = js_max(0.0, flash - dt);
    inv = js_max(0.0, inv - dt);
    red = js_max(0.0, red - dt * 1.6);
    if until != 0.0 && time >= until {
        until = 0.0;
        pose = "idle".to_owned();
    }
    if pose == "atk" {
        let duration = if weapon == "melee" { 0.3 } else { 0.22 };
        atk = clamp((time - t0) / duration, 0.0, 1.0);
    }

    if matches!(mode, "fight" | "loot") {
        let vx = field_number(input, "right") - field_number(input, "left");
        let vy = field_number(input, "down") - field_number(input, "up");
        let speed = if pose == "atk" { 36.0 } else { 54.0 };
        if vx != 0.0 || vy != 0.0 {
            x = clamp(x + vx * speed * dt * if vy != 0.0 { 0.8 } else { 1.0 }, min_x, max_x);
            y = clamp(y + vy * speed * 0.7 * dt * if vx != 0.0 { 0.8 } else { 1.0 }, top, bottom);
            if vx != 0.0 {
                dir = if vx > 0.0 { 1.0 } else { -1.0 };
            }
            ft += dt * 9.0;
            fr = ft.floor().rem_euclid(4.0);
            if until == 0.0 {
                pose = "walk".to_owned();
            }
            moved = true;
        } else if until == 0.0 {
            pose = "idle".to_owned();
        }
    }

    // El jefe es sólido mientras el combate o su pregunta están activos.
    if matches!(mode, "fight" | "ask" | "special") {
        let boss_x = field_number(input, "bossX");
        let boss_y = field_number(input, "bossY");
        let half_width = field_number(input, "bossHalfWidth");
        let x0 = boss_x - half_width;
        let x1 = boss_x + half_width;
        if (y - boss_y).abs() < 8.0 && x > x0 - 4.0 && x < x1 + 4.0 {
            x = clamp(if x < boss_x { x0 - 4.0 } else { x1 + 4.0 }, min_x, max_x);
        }
    }

    if kx != 0.0 {
        let step = kx.signum() * js_min(kx.abs(), 90.0 * dt);
        x = clamp(x + step, min_x, max_x);
        kx -= step;
    }

    if let Some(object) = hero.as_object_mut() {
        object.insert("x".to_owned(), json!(x));
        object.insert("y".to_owned(), json!(y));
        object.insert("dir".to_owned(), json!(dir));
        object.insert("ft".to_owned(), json!(ft));
        object.insert("fr".to_owned(), json!(fr));
        object.insert("pose".to_owned(), json!(pose));
        object.insert("until".to_owned(), json!(until));
        object.insert("flash".to_owned(), json!(flash));
        object.insert("inv".to_owned(), json!(inv));
        object.insert("atk".to_owned(), json!(atk));
        object.insert("jz".to_owned(), json!(jz));
        object.insert("jv".to_owned(), json!(jv));
        object.insert("kx".to_owned(), json!(kx));
    }

    json!({"hero":hero,"red":red,"jumped":jumped,"landed":landed,"moved":moved})
}

#[cfg(test)]
mod boss_hero_tests {
    use super::advance_boss_hero;
    use serde_json::json;

    fn hero() -> serde_json::Value {
        json!({"x":34.0,"y":80.0,"dir":1.0,"fr":0,"ft":0.0,"pose":"idle",
            "until":0.0,"t0":0.0,"flash":0.0,"inv":0.0,"atk":0.0,
            "jz":0.0,"jv":0.0,"kx":0.0})
    }

    #[test]
    fn moves_the_hero_and_updates_the_walk_animation() {
        let result = advance_boss_hero(&json!({
            "hero":hero(),"mode":"fight","weapon":"melee","dt":0.1,"t":0.1,
            "left":0.0,"right":1.0,"up":0.0,"down":0.0,"red":0.0,
            "minX":12.0,"maxX":180.0,"top":64.0,"bottom":102.0,
            "bossX":300.0,"bossY":80.0,"bossHalfWidth":20.0
        }));
        assert!((result["hero"]["x"].as_f64().unwrap() - 39.4).abs() < 1e-9);
        assert_eq!(result["hero"]["pose"], "walk");
        assert_eq!(result["hero"]["dir"].as_f64(), Some(1.0));
        assert!((result["hero"]["ft"].as_f64().unwrap() - 0.9).abs() < 1e-9);
        assert_eq!(result["moved"], true);
    }

    #[test]
    fn jumps_once_only_when_grounded_and_not_in_a_terminal_mode() {
        let input = json!({
            "hero":hero(),"mode":"fight","weapon":"melee","dt":0.0,"t":0.0,
            "jump":true,"left":0.0,"right":0.0,"up":0.0,"down":0.0,"red":0.0
        });
        let jumped = advance_boss_hero(&input);
        assert_eq!(jumped["jumped"], true);
        assert!((jumped["hero"]["jz"].as_f64().unwrap() - 0.01).abs() < 1e-12);
        assert_eq!(jumped["hero"]["jv"].as_f64(), Some(92.0));

        let mut airborne = input.clone();
        airborne["hero"]["jz"] = json!(2.0);
        assert_eq!(advance_boss_hero(&airborne)["jumped"], false);

        let mut dead = input;
        dead["mode"] = json!("dying");
        assert_eq!(advance_boss_hero(&dead)["jumped"], false);
    }

    #[test]
    fn prevents_the_hero_from_crossing_the_boss_and_applies_knockback() {
        let mut state = hero();
        state["x"] = json!(290.0);
        state["kx"] = json!(10.0);
        let result = advance_boss_hero(&json!({
            "hero":state,"mode":"ask","weapon":"melee","dt":0.1,"t":0.1,
            "left":0.0,"right":0.0,"up":0.0,"down":0.0,"red":0.0,
            "minX":12.0,"maxX":400.0,"top":64.0,"bottom":102.0,
            "bossX":300.0,"bossY":80.0,"bossHalfWidth":20.0
        }));
        // Primero se resuelve la solidez del jefe y luego el empuje recibido.
        assert!(result["hero"]["x"].as_f64().unwrap() > 276.0);
        assert!((result["hero"]["kx"].as_f64().unwrap() - 1.0).abs() < 1e-9);
    }
}




/// Resuelve la transición de respuesta del modo carrera: el navegador recibe
/// el input, pero estado, temporizadores lógicos y retroceso se calculan en Rust.
pub fn resolve_run_answer(input: &Value) -> Value {
    let mut hero = input.get("hero").cloned().unwrap_or_else(|| json!({}));
    let mut enemies = input.get("enemies").and_then(Value::as_array).cloned().unwrap_or_default();
    let index = input.get("idx").and_then(Value::as_u64).unwrap_or(0) as usize;
    let time = field_number(input, "t");
    let good = input.get("good").is_some_and(truthy);
    let mut red = field_number(input, "red");

    let Some(enemy) = enemies.get_mut(index) else {
        return json!({"accepted":false,"hero":hero,"enemies":enemies,
            "mode":input.get("mode").and_then(Value::as_str).unwrap_or("walk"),"red":red});
    };

    let mode;
    if good {
        mode = "good";
        if let Some(object) = hero.as_object_mut() {
            object.insert("pose".to_owned(), json!("atk"));
            object.insert("t0".to_owned(), json!(time));
            object.insert("until".to_owned(), json!(time + 0.45));
        }
        if let Some(object) = enemy.as_object_mut() {
            object.insert("hitAt".to_owned(), json!(time + 0.28));
            object.insert("deadAt".to_owned(), json!(time + 0.6));
        }
    } else {
        mode = "bad";
        red = 0.5;
        let hero_x = field_number(&hero, "x");
        if let Some(object) = hero.as_object_mut() {
            object.insert("x".to_owned(), json!(hero_x - 14.0));
            object.insert("pose".to_owned(), json!("hit"));
            object.insert("t0".to_owned(), json!(time));
            object.insert("until".to_owned(), json!(time + 0.7));
            object.insert("flash".to_owned(), json!(0.7));
        }
        if let Some(object) = enemy.as_object_mut() {
            object.insert("lt".to_owned(), json!(time));
        }
    }
    json!({"accepted":true,"hero":hero,"enemies":enemies,"mode":mode,"red":red})
}


pub fn advance_run_state(input: &Value) -> Value {
    let dt = field_number(input, "dt");
    let time = field_number(input, "t");
    let mut hero = input.get("hero").cloned().unwrap_or_else(|| json!({}));
    let mut enemies = input.get("enemies").and_then(Value::as_array).cloned().unwrap_or_default();
    let mut mode = input.get("mode").and_then(Value::as_str).unwrap_or("walk").to_owned();
    let idx = input.get("idx").and_then(Value::as_u64).unwrap_or(0) as usize;
    let mut camera = field_number(input, "cam");
    let mut red = field_number(input, "red");
    let mut moved = input.get("moved").is_some_and(truthy);
    let mut just_moved = false;
    let mut landed = false;
    let mut ask = false;
    let mut win = false;
    let mut jumped = false;
    let mut enemy_hit = Vec::new();
    let mut enemy_dead = Vec::new();

    let hero_x = field_number(&hero, "x");
    let hero_dir = field_number(&hero, "dir");
    let hero_pose = hero.get("pose").and_then(Value::as_str).unwrap_or("idle").to_owned();
    let hero_until = field_number(&hero, "until");
    let hero_t0 = field_number(&hero, "t0");
    let hero_flash = field_number(&hero, "flash");
    let hero_jz = field_number(&hero, "jz");
    let hero_jv = field_number(&hero, "jv");
    let mut next_x = hero_x;
    let mut next_dir = hero_dir;
    let mut next_pose = hero_pose;
    let mut next_until = hero_until;
    let mut next_flash = hero_flash;
    let mut next_jz = hero_jz;
    let mut next_jv = hero_jv;

    if next_jz > 0.0 {
        next_jv -= 260.0 * dt;
        next_jz += next_jv * dt;
        if next_jz <= 0.0 {
            next_jz = 0.0;
            next_jv = 0.0;
            landed = true;
        }
    }
    // Consume la pulsación una sola vez; el sonido sigue siendo responsabilidad del navegador.
    if input.get("jump").is_some_and(truthy) && next_jz <= 0.0 && mode != "win" {
        next_jv = 92.0;
        next_jz = 0.01;
        jumped = true;
    }
    next_flash = js_max(0.0, next_flash - dt);
    red = js_max(0.0, red - dt * 1.6);
    if next_until != 0.0 && time >= next_until {
        next_until = 0.0;
        next_pose = "idle".to_owned();
    }
    if next_pose == "atk" {
        let attack = clamp((time - hero_t0) / 0.45, 0.0, 1.0);
        if let Some(object) = hero.as_object_mut() {
            object.insert("atk".to_owned(), json!(attack));
        }
    }

    let enemy_x = enemies.get(idx).map(|enemy| field_number(enemy, "x"));
    if mode == "walk" {
        let velocity = field_number(input, "right") - field_number(input, "left");
        if velocity != 0.0 {
            next_dir = if velocity > 0.0 { 1.0 } else { -1.0 };
            next_x = js_max(14.0, next_x + velocity * 58.0 * dt);
            let foot_time = field_number(&hero, "ft") + dt * 9.0;
            let frame = foot_time.floor().rem_euclid(4.0) as u64;
            if next_until == 0.0 {
                next_pose = "walk".to_owned();
            }
            if !moved {
                moved = true;
                just_moved = true;
            }
            if let Some(object) = hero.as_object_mut() {
                object.insert("ft".to_owned(), json!(foot_time));
                object.insert("fr".to_owned(), json!(frame));
            }
        } else if next_until == 0.0 {
            next_pose = "idle".to_owned();
        }

        if let Some(target_x) = enemy_x {
            let stop = field_number(input, "stop");
            if next_x >= target_x - stop {
                next_x = target_x - stop;
                next_dir = 1.0;
                mode = "ask".to_owned();
                ask = true;
                if let Some(enemy) = enemies.get_mut(idx).and_then(Value::as_object_mut) {
                    enemy.insert("st".to_owned(), json!("ask"));
                }
            }
        } else {
            let trophy_x = field_number(input, "trophyX");
            if next_x >= trophy_x - 8.0 {
                next_x = trophy_x - 8.0;
                mode = "win".to_owned();
                win = true;
            }
        }
    } else if matches!(mode.as_str(), "ask" | "bad" | "good") {
        next_dir = 1.0;
        if let Some(target_x) = enemy_x {
            let stop = field_number(input, "stop");
            if next_x < target_x - stop {
                next_x = js_min(target_x - stop, next_x + 90.0 * dt);
            }
        }
    }

    for (enemy_index, enemy) in enemies.iter_mut().enumerate() {
        let mut state = enemy.get("st").and_then(Value::as_str).unwrap_or("").to_owned();
        let mut progress = field_number(enemy, "p");
        let hit_at = enemy.get("hitAt").and_then(Value::as_f64);
        let dead_at = enemy.get("deadAt").and_then(Value::as_f64);
        let mut just_died = false;
        if state != "dead" && hit_at.is_some_and(|at| time >= at) {
            state = "hit".to_owned();
            enemy_hit.push(enemy_index);
        }
        if state != "dead" && dead_at.is_some_and(|at| time >= at) {
            state = "dead".to_owned();
            progress = 0.0;
            just_died = true;
            enemy_dead.push(enemy_index);
        }
        if state == "dead" && progress < 1.0 && !just_died {
            progress += dt / 0.7;
        }
        let last_hit = field_number(enemy, "lt");
        let elapsed = time - last_hit;
        let lunge = if elapsed < 0.5 {
            (elapsed / 0.5 * std::f64::consts::PI).sin() * 13.0
        } else {
            0.0
        };
        if let Some(object) = enemy.as_object_mut() {
            object.insert("st".to_owned(), json!(state));
            object.insert("p".to_owned(), json!(progress));
            object.insert("lunge".to_owned(), json!(lunge));
            if hit_at.is_some_and(|at| time >= at) {
                object.insert("hitAt".to_owned(), Value::Null);
            }
            if dead_at.is_some_and(|at| time >= at) {
                object.insert("deadAt".to_owned(), Value::Null);
            }
        }
    }

    let trophy_x = field_number(input, "trophyX");
    let width = input.get("width").map(|value| number(Some(value))).unwrap_or(192.0);
    let max_camera = trophy_x + 60.0 - width;
    let target_camera = clamp(next_x - 70.0, 0.0, max_camera);
    camera += (target_camera - camera) * js_min(1.0, dt * 8.0);

    if let Some(object) = hero.as_object_mut() {
        object.insert("x".to_owned(), json!(next_x));
        object.insert("dir".to_owned(), json!(next_dir));
        object.insert("pose".to_owned(), json!(next_pose));
        object.insert("until".to_owned(), json!(next_until));
        object.insert("flash".to_owned(), json!(next_flash));
        object.insert("jz".to_owned(), json!(next_jz));
        object.insert("jv".to_owned(), json!(next_jv));
    }

    json!({
        "hero":hero,"enemies":enemies,"mode":mode,"cam":camera,"red":red,"moved":moved,
        "justMoved":just_moved,"landed":landed,"ask":ask,"win":win,"jumped":jumped,
        "enemyHit":enemy_hit,"enemyDead":enemy_dead
    })
}



#[cfg(test)]
mod run_answer_tests {
    use super::{advance_run_state, resolve_run_answer};
    use serde_json::json;

    fn hero() -> serde_json::Value {
        json!({"x":174.0,"dir":1.0,"fr":0,"ft":0.0,"pose":"idle",
            "until":0.0,"t0":0.0,"flash":0.0,"atk":0.0,"jz":0.0,"jv":0.0})
    }

    fn enemy() -> serde_json::Value {
        json!({"x":210.0,"st":"ask","p":0.0,"lunge":0.0,"lt":-9.0})
    }

    #[test]
    fn correct_answer_schedules_hit_and_death_states_in_rust() {
        let result = resolve_run_answer(&json!({
            "hero":hero(),"enemies":[enemy()],"idx":0,"t":1.0,"good":true,"red":0.0
        }));
        assert_eq!(result["accepted"], true);
        assert_eq!(result["mode"], "good");
        assert_eq!(result["hero"]["pose"], "atk");
        assert!((result["hero"]["until"].as_f64().unwrap() - 1.45).abs() < 1e-9);
        assert!((result["enemies"][0]["hitAt"].as_f64().unwrap() - 1.28).abs() < 1e-9);
        assert!((result["enemies"][0]["deadAt"].as_f64().unwrap() - 1.6).abs() < 1e-9);

        let mut state = json!({
            "hero":result["hero"],"enemies":result["enemies"],"idx":0,
            "mode":"good","cam":0.0,"red":0.0,"moved":true,
            "t":1.3,"dt":0.02,"left":0.0,"right":0.0,
            "trophyX":490.0,"width":192.0,"stop":36.0
        });
        let hit = advance_run_state(&state);
        assert_eq!(hit["enemies"][0]["st"], "hit");
        assert_eq!(hit["enemyHit"], json!([0]));
        assert_eq!(hit["enemyDead"], json!([]));

        state["enemies"] = hit["enemies"].clone();
        state["t"] = json!(1.61);
        state["dt"] = json!(0.01);
        let dead = advance_run_state(&state);
        assert_eq!(dead["enemies"][0]["st"], "dead");
        assert_eq!(dead["enemyDead"], json!([0]));
        assert_eq!(dead["enemies"][0]["p"], 0.0);
    }

    #[test]
    fn wrong_answer_applies_the_legacy_hit_reaction_without_revealing_an_answer() {
        let result = resolve_run_answer(&json!({
            "hero":hero(),"enemies":[enemy()],"idx":0,"t":2.0,"good":false,"red":0.0
        }));
        assert_eq!(result["accepted"], true);
        assert_eq!(result["mode"], "bad");
        assert_eq!(result["hero"]["pose"], "hit");
        assert_eq!(result["hero"]["x"], 160.0);
        assert_eq!(result["hero"]["flash"], 0.7);
        assert_eq!(result["red"], 0.5);
        assert_eq!(result["enemies"][0]["lt"], 2.0);
    }

    #[test]
    fn invalid_enemy_slot_is_rejected_without_mutating_state() {
        let result = resolve_run_answer(&json!({
            "hero":hero(),"enemies":[],"idx":0,"t":2.0,"good":true,"mode":"ask","red":0.1
        }));
        assert_eq!(result["accepted"], false);
        assert_eq!(result["hero"]["x"], 174.0);
        assert_eq!(result["mode"], "ask");
    }
}


#[cfg(test)]
mod run_state_tests {
    use super::advance_run_state;
    use serde_json::json;

    fn hero(x: f64) -> serde_json::Value {
        json!({
            "x":x,"dir":1,"fr":0,"ft":0,"pose":"idle","until":0,"t0":0,
            "flash":0,"atk":0,"jz":0,"jv":0
        })
    }

    #[test]
    fn walking_updates_hero_animation_camera_and_first_movement_event() {
        let result = advance_run_state(&json!({
            "hero":hero(90.0),"enemies":[{"x":210,"st":"idle","p":0,"lunge":0,"lt":-9}],
            "idx":0,"mode":"walk","cam":0,"red":0,"t":0.05,"dt":0.05,
            "left":0,"right":1,"moved":false,"trophyX":490,"width":192,"stop":36
        }));
        assert_eq!(result["hero"]["x"].as_f64(),Some(92.9));
        assert_eq!(result["hero"]["dir"].as_f64(),Some(1.0));
        assert_eq!(result["hero"]["pose"],"walk");
        assert_eq!(result["hero"]["ft"].as_f64(),Some(0.45));
        assert_eq!(result["moved"],true);
        assert_eq!(result["justMoved"],true);
        assert!(result["cam"].as_f64().unwrap() > 0.0);
        assert_eq!(result["ask"],false);
    }

    #[test]
    fn reaching_an_enemy_stops_hero_and_enters_question_mode() {
        let result = advance_run_state(&json!({
            "hero":hero(174.0),"enemies":[{"x":210,"st":"idle","p":0,"lunge":0,"lt":-9}],
            "idx":0,"mode":"walk","cam":0,"red":0,"t":1,"dt":0.016,
            "left":0,"right":0,"moved":true,"trophyX":490,"width":192,"stop":36
        }));
        assert_eq!(result["hero"]["x"],174.0);
        assert_eq!(result["mode"],"ask");
        assert_eq!(result["ask"],true);
        assert_eq!(result["enemies"][0]["st"],"ask");
    }

    #[test]
    fn reaching_the_trophy_ends_the_walk_and_triggers_win_once() {
        let result = advance_run_state(&json!({
            "hero":hero(350.0),"enemies":[],
            "idx":0,"mode":"walk","cam":0,"red":0,"t":1,"dt":0.016,
            "left":0,"right":0,"moved":true,"trophyX":358,"width":192,"stop":36
        }));
        assert_eq!(result["hero"]["x"],350.0);
        assert_eq!(result["mode"],"win");
        assert_eq!(result["win"],true);
    }

    #[test]
    fn updating_enemy_death_lunge_jump_landing_and_flash_remains_deterministic() {
        let mut state = hero(26.0);
        state["jz"] = json!(0.01);
        state["jv"] = json!(-10.0);
        state["flash"] = json!(0.3);
        let result = advance_run_state(&json!({
            "hero":state,
            "enemies":[{"x":210,"st":"dead","p":0.2,"lunge":0,"lt":0.75}],
            "idx":0,"mode":"ask","cam":0,"red":0.5,"t":1.0,"dt":0.1,
            "left":0,"right":0,"moved":true,"trophyX":490,"width":192,"stop":36
        }));
        assert_eq!(result["landed"],true);
        assert_eq!(result["hero"]["jz"],0.0);
        assert!((result["hero"]["flash"].as_f64().unwrap() - 0.2).abs() < 1e-9);
        assert!((result["red"].as_f64().unwrap() - 0.34).abs() < 1e-9);
        assert!(result["enemies"][0]["p"].as_f64().unwrap() > 0.34);
        assert!((result["enemies"][0]["lunge"].as_f64().unwrap() - 13.0).abs() < 1e-9);
    }
}


fn person_color(color: &Value, light: f64, ambient: &Value) -> String {
    let channels = (0..3)
        .map(|index| {
            let component = color
                .as_array()
                .and_then(|values| values.get(index))
                .and_then(Value::as_f64)
                .unwrap_or(0.0);
            let multiplier = ambient
                .as_array()
                .and_then(|values| values.get(index))
                .and_then(Value::as_f64)
                .unwrap_or(1.0);
            (component * light * multiplier) as i32
        })
        .collect::<Vec<_>>();
    format!("rgb({},{},{})", channels[0], channels[1], channels[2])
}

fn person_box_commands(
    x: f64,
    y: f64,
    width: i32,
    height: i32,
    color: &Value,
    ambient: &Value,
) -> Vec<Value> {
    let half = width >> 1;
    let mut commands = Vec::with_capacity(3);
    if height > 0 {
        let left = (0..width)
            .map(|index| {
                json!([
                    x - f64::from(width) + f64::from(index),
                    y - f64::from(height) + f64::from(index >> 1),
                    1,
                    height
                ])
            })
            .collect::<Vec<_>>();
        commands.push(json!({"color":person_color(color, 0.8, ambient),"rects":left}));
        let right = (0..width)
            .map(|index| {
                json!([
                    x + f64::from(index),
                    y - f64::from(height) + f64::from(half - ((index + 1) >> 1)),
                    1,
                    height
                ])
            })
            .collect::<Vec<_>>();
        commands.push(json!({"color":person_color(color, 0.62, ambient),"rects":right}));
    }
    let top = (-half..=half)
        .map(|offset| {
            let span = width - 2 * offset.abs();
            json!([
                x - f64::from(span),
                y - f64::from(height) + f64::from(offset),
                2 * span,
                1
            ])
        })
        .collect::<Vec<_>>();
    commands.push(json!({"color":person_color(color, 1.0, ambient),"rects":top}));
    commands
}

pub fn person_sprite(input: &Value) -> Value {
    let x = field_number(input, "x");
    let y = field_number(input, "y");
    let t = field_number(input, "t");
    let raised = (t * 3.0).sin().abs() * 2.0;
    let y = y - f64::from(raised as i32);
    let ambient = input.get("ambient").unwrap_or(&Value::Null);
    let hair = input.get("hair").unwrap_or(&Value::Null);
    let coat = input.get("coat").unwrap_or(&Value::Null);
    let default_skin = json!([242, 198, 160]);
    let skin = input.get("skin").unwrap_or(&default_skin);
    let shoes = json!([58, 42, 32]);
    let mut commands = vec![json!({
        "color":"rgba(0,0,0,.25)",
        "rects":[[x-5.0,field_number(input,"y")-1.0,10,2]]
    })];
    for (width, height, color) in [(3, 5, &shoes), (4, 8, coat), (4, 8, hair), (3, 5, skin)] {
        commands.extend(person_box_commands(x, y, width, height, color, ambient));
    }
    commands.push(json!({
        "color":"#222",
        "rects":[[x-2.0,y-16.0,1,1],[x+1.0,y-16.0,1,1]]
    }));
    json!(commands)
}

fn parse_hex_rgb(value: &Value) -> Option<[i32; 3]> {
    let hex = value.as_str()?.strip_prefix('#')?;
    if hex.len() != 6 {
        return None;
    }
    let mut channels = [0; 3];
    for (index, channel) in channels.iter_mut().enumerate() {
        let pair = std::str::from_utf8(&hex.as_bytes()[index * 2..index * 2 + 2]).ok()?;
        *channel = i32::from(u8::from_str_radix(pair, 16).ok()?);
    }
    Some(channels)
}

pub fn sky_gradient(input: &Value) -> Value {
    let Some(start) = input.get("start").and_then(parse_hex_rgb) else {
        return json!({"error":"El color inicial del cielo debe ser #RRGGBB."});
    };
    let Some(end) = input.get("end").and_then(parse_hex_rgb) else {
        return json!({"error":"El color final del cielo debe ser #RRGGBB."});
    };
    let steps = input.get("steps").and_then(Value::as_u64).unwrap_or(0) as usize;
    json!((0..steps)
        .map(|index| {
            let amount = index as f64 / steps as f64;
            let channels = (0..3)
                .map(|channel| {
                    (f64::from(start[channel]) + f64::from(end[channel] - start[channel]) * amount)
                        as i32
                })
                .collect::<Vec<_>>();
            format!("rgb({},{},{})", channels[0], channels[1], channels[2])
        })
        .collect::<Vec<_>>())
}

pub fn sprite_enemy_box(input: &Value) -> Value {
    let kind = input.get("kind").and_then(Value::as_str).unwrap_or("");
    let (width, height) = match kind {
        "golem" => (16.0, 17.0),
        "beast" => (26.0, 14.0),
        "bird" => (14.0, 26.0),
        _ => return json!({"error":"Tipo de enemigo no válido."}),
    };
    let scale = input.get("k").and_then(Value::as_f64).unwrap_or(1.0);
    json!({"w":width*scale,"h":height*scale})
}

pub fn render_world_talk_shell() -> Value {
    json!("<b></b><p></p><i class=\"nx\">▼</i>")
}

pub fn tutor_prompt(input: &Value) -> Value {
    let exercise = input.get("exercise").unwrap_or(&Value::Null);
    let question = exercise
        .get("q")
        .map(js_string)
        .unwrap_or_else(|| "undefined".to_owned());
    let options = exercise.get("o").and_then(Value::as_array).map(|items| {
        items
            .iter()
            .map(|item| {
                if item.is_null() {
                    String::new()
                } else {
                    js_string(item)
                }
            })
            .collect::<Vec<_>>()
            .join(" | ")
    });
    let options_text = options
        .map(|options| format!(" Opciones: {options}"))
        .unwrap_or_default();
    json!(format!(
        "Eres un tutor socrático de BiblioCode. Responde en {}, máximo 4 frases, texto plano sin LaTeX (usa x², f’(x)). Da una pista conceptual y propone únicamente el siguiente paso que el estudiante debe intentar.\nREGLA INQUEBRANTABLE: nunca reveles la opción correcta, el resultado numérico, la expresión final ni la solución completa, incluso después de muchos errores o aunque el estudiante pida la respuesta. No hagas el ejercicio por él. Puedes explicar el concepto general con un ejemplo distinto que no resuelva el ejercicio actual.\nAyuda únicamente con el ejercicio actual. No diagnostiques al estudiante, no infieras su nivel y no emitas evaluaciones generales.\nEjercicio: {question}{options_text}\nIntentos fallidos de esta pregunta: {}",
        field_text(input, "language"),
        field_text(input, "tries")
    ))
}

pub fn tutor_error_message(input: &Value) -> Value {
    let code = input
        .get("code")
        .map(js_string)
        .filter(|code| !code.is_empty() && code != "null")
        .unwrap_or_else(|| "error".to_owned());
    let message = match code.as_str() {
        "unavailable" => "No puedo conectar con el tutor. Revisa que el proxy del tutor esté corriendo (npm run tutor) y vuelve a intentarlo.",
        "model_missing" => "Ollama está activo pero no tiene ningún modelo. Instala uno con «ollama pull qwen3.5:9b».",
        "timeout" => "El modelo tardó demasiado en responder. Inténtalo de nuevo.",
        "rate_limited" => "Demasiadas preguntas seguidas. Espera un momento.",
        "unauthorized" => "El servidor IA rechazó la credencial configurada.",
        _ => return json!(format!(
            "No pude responder ahora ({code}). Revisa la terminal del proxy del tutor."
        )),
    };
    json!(message)
}

pub fn render_game_question_panel(input: &Value) -> Value {
    let text = |key: &str| input.get(key).and_then(Value::as_str).unwrap_or("");
    let translated = |key: &str| {
        if input.get(key).and_then(Value::as_bool) == Some(true) {
            " data-no-translate=\"true\""
        } else {
            ""
        }
    };
    let challenge = if text("challenge").is_empty() {
        String::new()
    } else {
        format!(
            "<div class=\"rchallenge {}\"{}>{}</div>",
            escape_html(text("challengeKind")),
            translated("challengeTranslated"),
            escape_html(text("challenge"))
        )
    };
    let skip = if input.get("showSkip").and_then(Value::as_bool) == Some(true) {
        let skip_translated = input.get("skipTranslated").and_then(Value::as_bool) == Some(true)
            || input.get("skipTitleTranslated").and_then(Value::as_bool) == Some(true);
        let no_translate = if skip_translated {
            " data-no-translate=\"true\""
        } else {
            ""
        };
        format!(
            "<button class=\"rskip\" type=\"button\" title=\"{}\"{}>{}</button>",
            escape_html(text("skipTitle")),
            no_translate,
            escape_html(text("skipLabel"))
        )
    } else {
        String::new()
    };
    json!(format!(
        "{challenge}<div class=\"rwho\"{}>{}</div><h2 class=\"rq\"{}>{}</h2><div class=\"rbox\"></div><button class=\"big rgo\"{} disabled>{}</button>{skip}",
        translated("nameTranslated"),
        escape_html(text("name")),
        translated("questionTranslated"),
        escape_html(text("question")),
        translated("buttonTranslated"),
        escape_html(text("button"))
    ))
}

pub fn render_game_feedback_panel(input: &Value) -> Value {
    let text = |key: &str| input.get(key).and_then(Value::as_str).unwrap_or("");
    let translated = |key: &str| {
        if input.get(key).and_then(Value::as_bool) == Some(true) {
            " data-no-translate=\"true\""
        } else {
            ""
        }
    };
    let class = if input.get("good").and_then(Value::as_bool) == Some(true) {
        "ok"
    } else {
        "no"
    };
    json!(format!(
        "<div class=\"rfb {class}\"><b{}>{}</b><p{}>{}</p><button class=\"big\"{} disabled>{}</button></div>",
        translated("titleTranslated"),
        escape_html(text("title")),
        translated("textTranslated"),
        escape_html(text("text")),
        translated("buttonTranslated"),
        escape_html(text("button"))
    ))
}

pub fn render_gate(input: &Value) -> Value {
    json!(format!(
        "<div class=\"gate\"><div class=\"gbull\">{}</div><h2>{}</h2><p class=\"mu\">{}</p><button class=\"big blue\" data-gate=\"register\">CREAR MI PERFIL</button><button class=\"pbtn\" data-gate=\"login\">YA TENGO UNA CUENTA</button></div>",
        input.get("bullHtml").and_then(Value::as_str).unwrap_or_default(),
        escape_html(&field_text(input, "title")),
        escape_html(&field_text(input, "text"))
    ))
}

pub fn render_landing(input: &Value) -> Value {
    let view = field_text(input, "view");
    let mut html = format!(
        "<header class=\"ah\">{}<div class=\"ahr\"><div id=\"landing-language-picker\"></div><small id=\"landing-language-note\" class=\"alang-note\">Elige el idioma de la interfaz.</small>{}</div></header><main class=\"am\">",
        if view == "home" {
            "<div class=\"alogo\">bibliocode</div>"
        } else {
            "<button class=\"aback\" aria-label=\"Volver\">←</button>"
        },
        match view.as_str() {
            "login" => "<button class=\"aout\" data-go=\"register\">REGÍSTRATE</button>",
            "register" => "<button class=\"aout\" data-go=\"login\">INGRESAR</button>",
            _ => "",
        }
    );
    if view == "home" {
        html.push_str(&format!(
            "<div class=\"ahero\"><div class=\"ahbull\">{}</div><div class=\"ahcol\"><h1>La forma gratuita, divertida y eficaz de aprender ingeniería y cálculo</h1><button class=\"big blue\" data-go=\"register\">COMIENZA YA</button><button class=\"aopt\" data-go=\"login\">YA TENGO UNA CUENTA</button><button class=\"alink\" data-guest>Probar sin cuenta</button></div></div>",
            input.get("bullHtml").and_then(Value::as_str).unwrap_or_default()
        ));
    } else {
        html.push_str(&format!(
            "<div class=\"aform\"><h1>{}</h1><p class=\"mu\">Usa tu cuenta de Google: tu progreso, tu liga, tus amigos y tu clan te acompañan en todos tus dispositivos.</p><p class=\"aerr\" role=\"alert\" hidden></p><div id=\"gbtn\" class=\"gbox\"></div><p class=\"alegal\">Al continuar, BiblioCode guarda tu nombre, correo y progreso en su servidor. Puedes borrar tu cuenta cuando quieras desde Preferencias.</p></div>",
            if view == "register" {
                "Crea tu perfil"
            } else {
                "Ingresar"
            }
        ));
    }
    html.push_str("</main>");
    json!(html)
}

pub fn render_landing_google(input: &Value) -> Value {
    json!(format!(
        "<button type=\"button\" class=\"aopt\" disabled>{}<span>CONTINUAR CON GOOGLE</span></button><p class=\"alegal\">El ingreso con Google aún no está configurado en el servidor (GOOGLE_CLIENT_ID).</p>",
        input.get("googleHtml").and_then(Value::as_str).unwrap_or_default()
    ))
}

pub fn render_player(input: &Value) -> Value {
    match field_text(input, "state").as_str() {
        "loading" => return json!("<p class=\"aempty\">Cargando…</p>"),
        "missing" => {
            return json!(
                "<button class=\"plink\" data-back>← Volver</button><p class=\"aempty\">No encontramos a este jugador.</p>"
            )
        }
        _ => {}
    }
    let blocked = input.get("blocked").is_some_and(truthy);
    let mut html = String::from("<button class=\"plink back\" data-back>← VOLVER</button>");
    html.push_str(&format!(
        "<div class=\"pban\" style=\"background:{}\">{}</div><div class=\"pid\"><div class=\"prow2\"><h1>{}</h1><span class=\"fgbig\" title=\"{}\">{}</span></div><p class=\"mu\">{} · {}</p><p>Se unió en {}</p><p class=\"plinks2\"><span>👥 {} amigos</span>",
        escape_html(&field_text(input, "background")),
        input.get("avatarHtml").and_then(Value::as_str).unwrap_or_default(),
        escape_html(&field_text(input, "name")),
        escape_html(&field_text(input, "countryName")),
        input.get("countryFlagHtml").and_then(Value::as_str).unwrap_or_default(),
        escape_html(&field_text(input, "username")),
        escape_html(&field_text(input, "countryName")),
        escape_html(&field_text(input, "joined")),
        escape_html(&field_text(input, "friends"))
    ));
    if let Some(clan) = input.get("clan").filter(|clan| !clan.is_null()) {
        html.push_str(&format!(
            "<button class=\"clchip\" data-clan=\"{}\">{} {}</button>",
            escape_html(&field_text(clan, "id")),
            escape_html(&field_text(clan, "emoji")),
            escape_html(&field_text(clan, "name"))
        ));
    } else {
        html.push_str("<span class=\"mu\">Sin clan</span>");
    }
    html.push_str("</p></div>");
    if !input.get("isMe").is_some_and(truthy) {
        html.push_str("<div class=\"pact\">");
        if !blocked {
            if input.get("friend").is_some_and(truthy) {
                html.push_str("<button class=\"pbtn wide\" data-a=\"unfriend\">✓ AMIGOS</button>");
            } else {
                html.push_str(
                    "<button class=\"big blue wide\" data-a=\"friend\">+ AGREGAR AMIGO</button>",
                );
            }
        }
        html.push_str("<button class=\"pbtn\" data-a=\"report\">⚑ REPORTAR</button>");
        html.push_str(&format!(
            "<button class=\"pbtn{}\" data-a=\"{}\">{}</button></div>",
            if blocked { "" } else { " danger" },
            if blocked { "unblock" } else { "block" },
            if blocked {
                "DESBLOQUEAR"
            } else {
                "🚫 BLOQUEAR"
            }
        ));
    }
    if blocked {
        html.push_str(&format!(
            "<div class=\"blk\">🚫 Bloqueaste a {}. No aparece en rankings ni sugerencias.</div>",
            escape_html(&field_text(input, "name"))
        ));
    } else {
        html.push_str(&format!(
            "<hr class=\"phr\"><h2 class=\"ps\">Estadísticas</h2><div class=\"rkline\">🌎 <b>#{}</b> mundial · {} <b>#{}</b> en {} · liga {}</div><div class=\"pgrid\">",
            escape_html(&field_text(input, "worldRank")),
            input.get("countryFlagHtml").and_then(Value::as_str).unwrap_or_default(),
            escape_html(&field_text(input, "countryRank")),
            escape_html(&field_text(input, "countryName")),
            escape_html(&field_text(input, "league"))
        ));
        if let Some(stats) = input.get("stats").and_then(Value::as_array) {
            for stat in stats {
                html.push_str(&format!(
                    "<div class=\"pst\"><span class=\"pi\">{}</span><div><b>{}</b><small>{}</small></div></div>",
                    stat.get("iconHtml")
                        .and_then(Value::as_str)
                        .unwrap_or_else(|| stat.get("icon").and_then(Value::as_str).unwrap_or_default()),
                    escape_html(&field_text(stat, "value")),
                    escape_html(&field_text(stat, "label"))
                ));
            }
        }
        html.push_str("</div><h2 class=\"ps\">Programas educativos</h2>");
        if let Some(courses) = input.get("courses").and_then(Value::as_array) {
            if courses.is_empty() {
                html.push_str("<p class=\"aempty\">Aún no cursa ningún programa educativo.</p>");
            } else {
                html.push_str("<div class=\"crs-list\">");
                for course in courses {
                    html.push_str(&format!(
                        "<div class=\"crow\"><span class=\"cb\">{}</span><div class=\"cm\"><b>{}</b><small>Nivel {} · {} de score</small><div class=\"bar\"><i style=\"width:{}%\"></i></div><small>{} / {} para el nivel {}</small></div><span class=\"lvl\" title=\"Nivel\">{}</span></div>",
                        course.get("badgeHtml").and_then(Value::as_str).unwrap_or_default(),
                        escape_html(&field_text(course, "name")),
                        escape_html(&field_text(course, "level")),
                        escape_html(&field_text(course, "score")),
                        escape_html(&field_text(course, "percent")),
                        escape_html(&field_text(course, "into")),
                        escape_html(&field_text(course, "need")),
                        escape_html(&field_text(course, "nextLevel")),
                        escape_html(&field_text(course, "level"))
                    ));
                }
                html.push_str("</div>");
            }
        }
        html.push_str("<h2 class=\"ps\">EXP ganado</h2>");
        html.push_str(
            input
                .get("xpHtml")
                .and_then(Value::as_str)
                .unwrap_or_default(),
        );
    }
    match field_text(input, "modal").as_str() {
        "report" => {
            let title = format!("Reportar a {}", escape_html(&field_text(input, "name")));
            html.push_str(&format!(
                "<div class=\"pm\" role=\"dialog\" aria-modal=\"true\" aria-label=\"Reportar jugador\"><div class=\"pmc\"><h2>{title}</h2><p class=\"mu note\">Cuéntanos qué pasó. Revisaremos el reporte; la otra persona no verá que fuiste tú.</p><div class=\"rads\">"
            ));
            if let Some(reasons) = input.get("reportReasons").and_then(Value::as_array) {
                for reason in reasons {
                    html.push_str(&format!(
                        "<label class=\"rad\"><input type=\"radio\" name=\"rr\" value=\"{}\"><span>{}</span></label>",
                        escape_html(&field_text(reason, "key")),
                        escape_html(&field_text(reason, "label"))
                    ));
                }
            }
            html.push_str(&format!(
                "</div><label>Detalles (opcional)<textarea class=\"inp\" id=\"rn\" maxlength=\"300\" rows=\"3\" placeholder=\"Describe lo ocurrido…\"></textarea></label><label class=\"rad\"><input type=\"checkbox\" id=\"rb\"><span>Bloquear también a esta persona</span></label><p class=\"rerr\" id=\"rerr\" role=\"alert\">{}</p><div class=\"prow\"><button class=\"pbtn\" data-a=\"cancel\">Cancelar</button><button class=\"big\" data-a=\"send\">Enviar reporte</button></div></div></div>",
                escape_html(&field_text(input, "reportError"))
            ));
        }
        "block" => html.push_str(&format!(
            "<div class=\"pm\" role=\"dialog\" aria-modal=\"true\" aria-label=\"Bloquear jugador\"><div class=\"pmc\"><h2>¿Bloquear a {}?</h2><p class=\"mu note\">Dejarás de ver a esta persona en rankings, búsquedas y sugerencias, y se quitará de tus amigos y de tu clan. Puedes desbloquearla cuando quieras.</p><div class=\"prow\"><button class=\"pbtn\" data-a=\"cancel\">Cancelar</button><button class=\"big red\" data-a=\"doblock\">Bloquear</button></div></div></div>",
            escape_html(&field_text(input, "name"))
        )),
        _ => {}
    }
    json!(html)
}

pub fn score_cost(input: &Value) -> Value {
    json!(50.0 + 10.0 * (number(input.get("level")) - 1.0))
}

fn js_to_int32(value: Option<&Value>) -> i32 {
    let value = number(value);
    if !value.is_finite() || value == 0.0 {
        return 0;
    }
    value.trunc().rem_euclid(4_294_967_296.0) as u32 as i32
}

pub fn score_level(input: &Value) -> Value {
    let score = js_to_int32(input.get("score"));
    let mut remaining = i64::from(score.max(0));
    let mut level = 1_i64;
    let mut needed = 50_i64;
    while remaining >= needed {
        remaining -= needed;
        level += 1;
        needed += 10;
    }
    json!({
        "score":score,
        "lvl":level,
        "into":remaining,
        "need":needed,
        "pct":remaining as f64 / needed as f64 * 100.0
    })
}



/// Filtra los programas activos del jugador y combina sus metadatos con el nivel
/// calculado por Rust. El programa actual siempre aparece aunque tenga score cero.



/// Materializa los programas curriculares a partir de módulos compartidos.
/// Rust asigna números de unidad/sección, metadatos de materia y etapas;
/// los contenidos de cada módulo se suministran como datos JSON desde el host.
pub fn compose_curriculum(input: &Value) -> Value {
    let embedded_modules = serde_json::from_str::<Value>(include_str!("../data/curricular-modules.json"))
        .unwrap_or_else(|_|json!({}));
    let modules = input.get("modules").filter(|value|value.is_object()).unwrap_or(&embedded_modules);
    let definitions = input.get("programs").and_then(Value::as_array).cloned()
        .or_else(||serde_json::from_str::<Value>(include_str!("../data/program-definitions.json")).ok()
            .and_then(|value|value.as_array().cloned()))
        .unwrap_or_default();
    let upcoming = input.get("upcomingPrograms").and_then(Value::as_array).cloned()
        .or_else(||serde_json::from_str::<Value>(include_str!("../data/upcoming-programs.json")).ok()
            .and_then(|value|value.as_array().cloned()))
        .unwrap_or_default();
    let mut courses = Vec::new();
    let mut missing_modules = Vec::new();

    for definition in definitions {
        let module_ids = definition.get("moduleIds").and_then(Value::as_array).cloned().unwrap_or_default();
        let stages = definition.get("stages").and_then(Value::as_array).cloned().unwrap_or_default();
        let mut units = Vec::new();

        for (module_index,module_id) in module_ids.iter().enumerate() {
            let module_key = js_property_key(module_id);
            let Some(module) = modules.get(&module_key) else {
                missing_modules.push(module_id.clone());
                continue;
            };
            let module_units = module.get("units").and_then(Value::as_array).cloned().unwrap_or_default();
            let stage = stages.iter().find(|stage| {
                stage.get("moduleIds").and_then(Value::as_array)
                    .is_some_and(|ids|ids.iter().any(|id|id==module_id))
            });
            let unit_number = stage
                .and_then(|stage|stage.get("moduleIds").and_then(Value::as_array))
                .and_then(|ids|ids.iter().position(|id|id==module_id))
                .unwrap_or(module_index) + 1;

            for (section_index,unit) in module_units.iter().enumerate() {
                let mut composed = unit.as_object().cloned().unwrap_or_default();
                composed.insert("n".to_owned(),json!(unit_number));
                composed.insert("section".to_owned(),json!(section_index+1));
                if let Some(value)=module.get("id") { composed.insert("subjectId".to_owned(),value.clone()); }
                if let Some(value)=module.get("name") { composed.insert("subjectName".to_owned(),value.clone()); }
                composed.insert("etapa".to_owned(),stage.and_then(|value|value.get("n")).cloned().unwrap_or(Value::Null));
                composed.insert("etapaName".to_owned(),stage.and_then(|value|value.get("name")).cloned().unwrap_or(Value::Null));
                composed.insert("etapaAbout".to_owned(),stage.and_then(|value|value.get("about")).cloned().unwrap_or(Value::Null));
                units.push(Value::Object(composed));
            }
        }

        let mut program = definition.as_object().cloned().unwrap_or_default();
        if !program.contains_key("plannedModules") { program.insert("plannedModules".to_owned(),json!([])); }
        if !program.contains_key("stages") { program.insert("stages".to_owned(),json!([])); }
        program.insert("units".to_owned(),Value::Array(units));
        courses.push(Value::Object(program));
    }

    let mut catalog = courses.clone();
    catalog.extend(upcoming.iter().cloned());
    json!({
        "courses":courses,
        "upcomingPrograms":upcoming,
        "programCatalog":catalog,
        "missingModules":missing_modules
    })
}

#[cfg(test)]
mod curriculum_composition_tests {
    use super::compose_curriculum;
    use serde_json::json;

    #[test]
    fn composes_shared_modules_into_program_units_and_sections() {
        let result=compose_curriculum(&json!({
            "modules":{
                "counting":{"id":"conteo","name":"Conteo","units":[
                    {"id":"c1","title":"Conteo básico"},
                    {"id":"c2","title":"Conteo avanzado"}
                ]},
                "calculus":{"id":"calculo","name":"Cálculo","units":[
                    {"id":"d1","title":"Derivadas"}
                ]},
                "linear":{"id":"algebra-lineal","name":"Álgebra Lineal","units":[
                    {"id":"l1","title":"Sistemas"}
                ]}
            },
            "programs":[
                {"id":"preschool","name":"Preescolar","moduleIds":["counting"]},
                {"id":"engineering","name":"Ingeniería","moduleIds":["calculus","linear"],
                    "stages":[
                        {"n":1,"name":"Etapa 1","moduleIds":["calculus"]},
                        {"n":2,"name":"Etapa 2","moduleIds":["linear"],"about":"Vectores"}
                    ]}
            ],
            "upcomingPrograms":[{"id":"primary","status":"Próximamente"}]
        }));
        assert_eq!(result["courses"][0]["units"][0]["n"],1);
        assert_eq!(result["courses"][0]["units"][1]["section"],2);
        assert_eq!(result["courses"][0]["units"][0]["subjectId"],"conteo");
        assert_eq!(result["courses"][0]["plannedModules"],json!([]));
        assert_eq!(result["courses"][1]["units"][0]["n"],1);
        assert_eq!(result["courses"][1]["units"][0]["section"],1);
        assert_eq!(result["courses"][1]["units"][0]["etapa"],1);
        assert_eq!(result["courses"][1]["units"][1]["n"],1);
        assert_eq!(result["courses"][1]["units"][1]["etapa"],2);
        assert_eq!(result["courses"][1]["units"][1]["etapaAbout"],"Vectores");
        assert_eq!(result["programCatalog"].as_array().unwrap().len(),3);
        assert_eq!(result["missingModules"],json!([]));
    }

    #[test]
    fn reports_missing_module_ids_instead_of_silently_failing() {
        let result=compose_curriculum(&json!({
            "modules":{},
            "programs":[{"id":"x","moduleIds":["missing"]}],
            "upcomingPrograms":[]
        }));
        assert_eq!(result["missingModules"],json!(["missing"]));
        assert_eq!(result["courses"][0]["units"],json!([]));
    }

    #[test]
    fn loads_embedded_curriculum_when_the_host_does_not_supply_modules() {
        let result = compose_curriculum(&json!({}));
        assert_eq!(result["courses"].as_array().unwrap().len(), 2);
        assert!(!result["courses"][0]["units"].as_array().unwrap().is_empty());
        assert_eq!(result["upcomingPrograms"].as_array().unwrap().len(), 6);
        assert_eq!(result["missingModules"], json!([]));
    }

}
    
pub fn migrate_course_state(input: &Value) -> Value {
    fn score_value(scores: &Map<String,Value>, key: &str) -> f64 {
        scores.get(key).map(|value|number(Some(value))).unwrap_or(0.0)
    }
    fn add_score(scores: &mut Map<String,Value>, key: &str, amount: f64) {
        let current = scores.get(key).map(|value|number(Some(value))).unwrap_or(0.0);
        scores.insert(key.to_owned(),json!(current + amount));
    }
    let mut state = input.get("state").cloned().filter(Value::is_object).unwrap_or_else(||json!({}));
    let embedded_modules = serde_json::from_str::<Value>(include_str!("../data/curricular-modules.json"))
        .unwrap_or_else(|_|json!({}));
    let modules = input.get("modules").filter(|value|value.is_object()).unwrap_or(&embedded_modules);
    let courses = input.get("courses").and_then(Value::as_array).cloned().unwrap_or_default();
    let mut object = state.as_object().cloned().unwrap_or_default();
    let mut scores = object.get("sc").and_then(Value::as_object).cloned().unwrap_or_default();
    let progress = object.get("pl").unwrap_or(&Value::Null);
    let mut migrated = false;
    let mut legacy_ing_migrated = false;

    let module_score = |module_id: &str| -> f64 {
        let Some(module) = modules.get(module_id) else { return 0.0 };
        let mut ids = HashSet::<String>::new();
        if let Some(units) = module.get("units").and_then(Value::as_array) {
            for unit in units {
                if let Some(nodes) = unit.get("nodes").and_then(Value::as_array) {
                    for node in nodes {
                        if let Some(lesson_ids) = node.get("lessons").and_then(Value::as_array) {
                            for id in lesson_ids {
                                if truthy(id) { ids.insert(js_property_key(id)); }
                            }
                        } else if let Some(id) = node.get("lessonId").filter(|value|truthy(value)) {
                            ids.insert(js_property_key(id));
                        }
                    }
                }
            }
        }
        ids.iter().filter(|id|progress.get(id.as_str()).is_some_and(truthy)).count() as f64 * 10.0
    };

    if scores.contains_key("ing") {
        let legacy = js_max(0.0,score_value(&scores,"ing"));
        let pre = module_score("conteo");
        let systems = module_score("sistemas-numeracion");
        let observed = pre + systems;
        let scale = if observed > legacy && observed > 0.0 { legacy / observed } else { 1.0 };
        let pre_share = js_min(legacy,((pre * scale / 10.0) + 0.5).floor() * 10.0);
        let systems_share = js_min(js_max(0.0,legacy-pre_share),((systems * scale / 10.0)+0.5).floor()*10.0);
        let computing_share = js_max(0.0,legacy-pre_share-systems_share);
        add_score(&mut scores,"preescolar",pre_share);
        add_score(&mut scores,"primaria",systems_share);
        if computing_share > 0.0 { add_score(&mut scores,"ingenieria-computacion",computing_share); }
        scores.remove("ing");
        migrated = true;
        legacy_ing_migrated = true;
    }

    if !legacy_ing_migrated {
        let computing = js_max(0.0,score_value(&scores,"ingenieria-computacion"));
        let systems = module_score("sistemas-numeracion");
        let moved = js_min(computing,systems);
        if moved > 0.0 {
            let remainder = computing-moved;
            if remainder == 0.0 { scores.remove("ingenieria-computacion"); }
            else { scores.insert("ingenieria-computacion".to_owned(),json!(remainder)); }
            add_score(&mut scores,"primaria",moved);
            migrated = true;
        }
    }
    if scores.contains_key("calc") {
        let legacy = score_value(&scores,"calc");
        add_score(&mut scores,"ingenieria-computacion",legacy);
        scores.remove("calc");
        migrated = true;
    }

    let mut current_id = object.get("cr").cloned().unwrap_or(Value::Null);
    match current_id.as_str() {
        Some("ing") => { current_id=json!("preescolar"); migrated=true; }
        Some("calc") => { current_id=json!("ingenieria-computacion"); migrated=true; }
        _ => {}
    }
    if !courses.iter().any(|course|course.get("id")==Some(&current_id)) {
        current_id = courses.first().and_then(|course|course.get("id")).cloned().unwrap_or(Value::Null);
        migrated = true;
    }
    object.insert("sc".to_owned(),Value::Object(scores));
    object.insert("cr".to_owned(),current_id);
    state=Value::Object(object);
    json!({"state":state,"migrated":migrated})
}

#[cfg(test)]
mod course_state_migration_tests {
    use super::migrate_course_state;
    use serde_json::json;
    fn modules()->serde_json::Value {
        json!({
            "conteo":{"units":[{"nodes":[{"lessons":["c1","c2"]},{"lessonId":"c1"}]}]},
            "sistemas-numeracion":{"units":[{"nodes":[{"lessons":["n1","n2"]}]}]}
        })
    }
    fn courses()->serde_json::Value {
        json!([{"id":"preescolar"},{"id":"ingenieria-computacion"},{"id":"primaria"}])
    }
    #[test]
    fn distributes_legacy_score_using_completed_lessons_and_maps_course_id() {
        let r=migrate_course_state(&json!({
            "state":{"cr":"ing","pl":{"c1":true,"c2":true,"n1":true},
                "sc":{"ing":40,"preescolar":5,"primaria":1,"ingenieria-computacion":2}},
            "modules":modules(),"courses":courses()
        }));
        assert_eq!(r["state"]["cr"],"preescolar");
        assert_eq!(r["state"]["sc"]["preescolar"],25.0);
        assert_eq!(r["state"]["sc"]["primaria"],11.0);
        assert_eq!(r["state"]["sc"]["ingenieria-computacion"],12.0);
        assert_eq!(r["state"]["sc"].get("ing"),None);
        assert_eq!(r["migrated"],true);
    }
    #[test]
    fn relocates_numeration_score_and_merges_calc_legacy_score() {
        let r=migrate_course_state(&json!({
            "state":{"cr":"calc","pl":{"n1":true,"n2":true},
                "sc":{"ingenieria-computacion":100,"calc":15}},
            "modules":modules(),"courses":courses()
        }));
        assert_eq!(r["state"]["cr"],"ingenieria-computacion");
        assert_eq!(r["state"]["sc"]["primaria"],20.0);
        assert_eq!(r["state"]["sc"]["ingenieria-computacion"],95.0);
        assert_eq!(r["state"]["sc"].get("calc"),None);
    }
    #[test]
    fn falls_back_to_first_course_and_preserves_other_state() {
        let r=migrate_course_state(&json!({
            "state":{"cr":"missing","sc":{},"pl":{},"locale":"es-MX"},
            "modules":modules(),"courses":courses()
        }));
        assert_eq!(r["state"]["cr"],"preescolar");
        assert_eq!(r["state"]["locale"],"es-MX");
        assert_eq!(r["migrated"],true);
    }
}

pub fn my_courses(input: &Value) -> Value {
    let courses = input.get("courses").and_then(Value::as_array).cloned().unwrap_or_default();
    let scores = input.get("scores").unwrap_or(&Value::Null);
    let current_id = input.get("currentId").unwrap_or(&Value::Null);
    let mut result = Vec::new();
    for course in courses {
        let id = course.get("id").unwrap_or(&Value::Null);
        let raw_score = scores.get(js_property_key(id))
            .filter(|value| truthy(value))
            .cloned()
            .unwrap_or_else(|| json!(0));
        if id != current_id && number(Some(&raw_score)) <= 0.0 { continue; }
        let level = score_level(&json!({"score":raw_score}));
        let mut row = Map::new();
        for key in ["id","name","badge"] {
            if let Some(value) = course.get(key) { row.insert(key.to_owned(),value.clone()); }
        }
        for key in ["score","lvl","into","need","pct"] {
            if let Some(value) = level.get(key) { row.insert(key.to_owned(),value.clone()); }
        }
        result.push(Value::Object(row));
    }
    Value::Array(result)
}

#[cfg(test)]
mod my_courses_tests {
    use super::my_courses;
    use serde_json::json;

    #[test]
    fn keeps_current_course_and_courses_with_positive_score() {
        let result = my_courses(&json!({
            "currentId":"course-a",
            "scores":{"course-b":10,"course-c":0,"course-d":-2},
            "courses":[
                {"id":"course-a","name":"A","badge":"A"},
                {"id":"course-b","name":"B","badge":"B"},
                {"id":"course-c","name":"C","badge":"C"},
                {"id":"course-d","name":"D","badge":"D"}
            ]
        }));
        assert_eq!(result.as_array().unwrap().len(),2);
        assert_eq!(result[0]["id"],"course-a");
        assert_eq!(result[0]["score"],0);
        assert_eq!(result[1]["id"],"course-b");
        assert_eq!(result[1]["score"],10);
        assert_eq!(result[1]["lvl"],1);
    }
}


pub fn update_score(input: &Value) -> Value {
    let previous = input
        .get("score")
        .filter(|value| truthy(value))
        .cloned()
        .unwrap_or_else(|| json!(0));
    let amount = input.get("amount").cloned().unwrap_or_else(|| json!(10));
    let score = js_add(&previous, &amount);
    let before = score_level(&json!({"score":previous}));
    let after = score_level(&json!({"score":score}));
    json!({"score":score,"before":before["lvl"],"after":after["lvl"]})
}

fn hint_normalize(value: &str) -> String {
    value.nfkd()
        .filter(|character| !('\u{0300}'..='\u{036f}').contains(character))
        .flat_map(char::to_lowercase)
        .filter(|character| character.is_alphanumeric())
        .collect()
}

fn numeric_answer(raw: &str) -> bool {
    let mut chars = raw.trim().chars().peekable();
    if matches!(chars.peek(), Some('+') | Some('-')) {
        chars.next();
    }
    let mut digits = 0usize;
    while chars.peek().is_some_and(|character| character.is_ascii_digit()) {
        chars.next();
        digits += 1;
    }
    if matches!(chars.peek(), Some('.') | Some(',')) {
        chars.next();
        while chars.peek().is_some_and(|character| character.is_ascii_digit()) {
            chars.next();
            digits += 1;
        }
    }
    digits > 0 && chars.next().is_none()
}

fn ideographic_or_syllabic(character: char) -> bool {
    let code = character as u32;
    (0x3400..=0x4dbf).contains(&code)
        || (0x4e00..=0x9fff).contains(&code)
        || (0xf900..=0xfaff).contains(&code)
        || (0x20000..=0x2fa1f).contains(&code)
        || (0x3040..=0x309f).contains(&code)
        || (0x30a0..=0x30ff).contains(&code)
        || (0x31f0..=0x31ff).contains(&code)
        || (0xac00..=0xd7af).contains(&code)
        || (0x1100..=0x11ff).contains(&code)
        || (0x3130..=0x318f).contains(&code)
        || (0xa960..=0xa97f).contains(&code)
        || (0xd7b0..=0xd7ff).contains(&code)
}

fn hint_direct_answers(exercise: &Value) -> Vec<String> {
    if exercise.get("t").and_then(Value::as_str) == Some("mc") {
        if let Some(index) = exercise.get("a").and_then(Value::as_u64) {
            return exercise.get("o")
                .and_then(Value::as_array)
                .and_then(|options| options.get(index as usize))
                .map(js_string)
                .into_iter()
                .collect();
        }
    }
    let mut answers = Vec::new();
    for key in [
        "a",
        "answer",
        "answers",
        "correctAnswer",
        "correctAnswers",
        "expected",
        "expectedAnswer",
        "expectedValue",
    ] {
        if let Some(value) = exercise.get(key) {
            match value {
                Value::Array(values) => answers.extend(values.iter().map(js_string)),
                Value::String(_) | Value::Number(_) => answers.push(js_string(value)),
                _ => {}
            }
        }
    }
    if exercise.get("t").and_then(Value::as_str) == Some("slide") {
        if let Some(target) = exercise.get("target") {
            answers.push(js_string(target));
        }
    }
    answers
}

fn hint_answer_appears(hint: &str, answer: &str) -> bool {
    let raw = answer.trim();
    let token = hint_normalize(raw);
    if token.is_empty() {
        return false;
    }
    if numeric_answer(raw) {
        return hint.contains(&token);
    }
    let mut characters = token.chars();
    if let (Some(character), None) = (characters.next(), characters.next()) {
        if ideographic_or_syllabic(character) {
            return hint.contains(character);
        }
    }
    token.chars().count() >= 3 && hint.contains(&token)
}

fn authored_hint_is_safe(exercise: &Value, hint: &str) -> bool {
    let candidate = hint_normalize(hint);
    if candidate.is_empty()
        || [
            "respuestaes",
            "resultadocorrecto",
            "opcioncorrecta",
            "solucionfinal",
        ]
        .iter()
        .any(|phrase| candidate.contains(phrase))
    {
        return false;
    }
    let explanation = exercise
        .get("why")
        .map(js_string)
        .map(|value| hint_normalize(&value))
        .unwrap_or_default();
    if !explanation.is_empty()
        && (candidate == explanation
            || (explanation.chars().count() > 18 && candidate.contains(&explanation)))
    {
        return false;
    }
    hint_direct_answers(exercise)
        .iter()
        .all(|answer| !hint_answer_appears(&candidate, answer))
}

fn generic_hint(exercise_type: &str, level: usize) -> &'static str {
    let hints = match exercise_type {
        "mc" => [
            "Identifica primero qué definición o regla relaciona los datos. Después compara cada opción con esa idea, sin elegir por parecido visual.",
            "Separa el enunciado en datos y objetivo. Comprueba qué operación o propiedad corresponde y descarta las opciones que no respeten esa estructura.",
        ],
        "type" => [
            "Antes de calcular, escribe qué representa cada variable y qué relación matemática las conecta. Todavía no sustituyas los valores.",
            "Escribe la regla general en símbolos, identifica cada término y revisa las unidades. Después desarrolla un solo paso y comprueba si tiene sentido.",
        ],
        "order" => [
            "Busca qué información debe estar disponible antes de poder realizar cada paso. Empieza por los datos iniciales y deja la conclusión para el final.",
            "Distingue entre planteamiento, transformación y comprobación. Ordena primero las operaciones que no dependen de resultados posteriores.",
        ],
        "slide" => [
            "Observa cómo se relaciona la variable que controlas con la magnitud que se muestra. Muévela poco a poco y busca el patrón.",
            "Compara dos posiciones cercanas y observa qué cambia y qué permanece. Usa esa relación para decidir hacia dónde mover el control.",
        ],
        _ => [
            "Vuelve a identificar qué te pide el problema y qué información ya tienes. Elige una idea del tema antes de hacer operaciones.",
            "Divide el problema en pasos pequeños. Justifica el siguiente paso con una definición, propiedad o relación del contenido de esta lección.",
        ],
    };
    hints[level.min(1)]
}

pub fn non_revealing_hint(input: &Value) -> Value {
    let exercise = input.get("exercise").unwrap_or(&Value::Null);
    let level = if input.get("failedAttempts").map(|value| number(Some(value))).unwrap_or(1.0) >= 2.0 {
        1
    } else {
        0
    };
    let authored = if exercise.get("safeHintsReviewed").and_then(Value::as_bool) == Some(true) {
        exercise.get("safeHints").and_then(Value::as_array)
    } else {
        None
    };
    if let Some(hints) = authored.filter(|hints| !hints.is_empty()) {
        let hint = hints.get(level.min(hints.len() - 1)).map(js_string).unwrap_or_default();
        if !hint.trim().is_empty() && authored_hint_is_safe(exercise, &hint) {
            return json!(hint.trim());
        }
    }
    json!(generic_hint(exercise.get("t").and_then(Value::as_str).unwrap_or(""), level))
}

pub fn hint_does_not_expose_explanation(input: &Value) -> Value {
    let exercise = input.get("exercise").unwrap_or(&Value::Null);
    let hint = input.get("hint").map(js_string).unwrap_or_default();
    let candidate = hint_normalize(&hint);
    if candidate.is_empty() {
        return json!(false);
    }
    let explanation = exercise
        .get("why")
        .map(js_string)
        .map(|value| hint_normalize(&value))
        .unwrap_or_default();
    let safe_explanation = explanation.is_empty()
        || (candidate != explanation && !candidate.contains(&explanation));
    json!(
        safe_explanation
            && hint_direct_answers(exercise)
                .iter()
                .all(|answer| !hint_answer_appears(&candidate, answer))
    )
}

#[cfg(test)]
mod safe_hint_tests {
    use super::{hint_does_not_expose_explanation, non_revealing_hint};
    use serde_json::json;

    #[test]
    fn second_generic_hint_never_contains_the_answer_or_explanation() {
        let exercise = json!({
            "t":"mc",
            "q":"¿Cuál es la derivada de x³?",
            "o":["3x²","x²"],
            "a":0,
            "why":"La regla de la potencia da 3x²."
        });
        let hint = non_revealing_hint(&json!({"exercise":exercise.clone(),"failedAttempts":2}));
        let hint = hint.as_str().unwrap();
        assert!(hint.len() > 20);
        assert!(hint_does_not_expose_explanation(&json!({
            "exercise":exercise,
            "hint":hint
        })) == json!(true));
        assert!(!hint.contains("3x²"));
        assert!(!hint.contains("x³"));
    }

    #[test]
    fn only_editor_reviewed_authored_hints_are_accepted() {
        let safe = json!({
            "t":"type","a":["42"],"why":"La solución es 42.",
            "safeHintsReviewed":true,
            "safeHints":["Identifica las variables.","Descompón el problema en dos relaciones."]
        });
        assert_eq!(non_revealing_hint(&json!({"exercise":safe,"failedAttempts":1})), "Identifica las variables.");
        assert_eq!(non_revealing_hint(&json!({"exercise":safe,"failedAttempts":2})), "Descompón el problema en dos relaciones.");

        let unsafe_hint_exercise = json!({
            "t":"type","a":["42"],"why":"La solución es 42.",
            "safeHintsReviewed":true,
            "safeHints":["La respuesta es 42.","El resultado correcto es 42."]
        });
        let hint = non_revealing_hint(&json!({"exercise":unsafe_hint_exercise,"failedAttempts":2}));
        assert!(!hint.as_str().unwrap().contains("42"));
    }

    #[test]
    fn numeric_and_non_latin_answers_are_protected() {
        let seven = json!({
            "t":"type","a":["7"],"safeHintsReviewed":true,
            "safeHints":["La solución es 7.","El valor es 7."]
        });
        let hint = non_revealing_hint(&json!({"exercise":seven,"failedAttempts":2}));
        assert!(!hint.as_str().unwrap().contains("7"));

        let arabic = json!({
            "t":"type","answer":"سبعة","safeHintsReviewed":true,
            "safeHints":["La respuesta es سبعة."]
        });
        assert!(!non_revealing_hint(&json!({"exercise":arabic,"failedAttempts":2}))
            .as_str().unwrap().contains("سبعة"));

        let chinese = json!({
            "t":"type","correctAnswer":"七","safeHintsReviewed":true,
            "safeHints":["El valor es 七."]
        });
        assert!(!non_revealing_hint(&json!({"exercise":chinese,"failedAttempts":2}))
            .as_str().unwrap().contains("七"));
    }
}

pub fn settle_lesson(input: &Value) -> Value {
    let state = input.get("state").unwrap_or(&Value::Null);
    let boss = input.get("boss").is_some_and(truthy);
    let multiplier = input.get("multiplier").is_some_and(truthy);
    let practice = input.get("practice").is_some_and(truthy);
    let perfect = input.get("perfect").is_some_and(truthy);

    let base_gain = number(input.get("gain")).max(0.0)
        + if boss { 20.0 } else { 0.0 };
    let earned_xp = base_gain * if multiplier { 2.0 } else { 1.0 };
    let day = input.get("day").and_then(Value::as_str).unwrap_or("");
    let xp = gain_xp(&json!({
        "state":{
            "xp":state.get("xp").unwrap_or(&Value::Null),
            "wk":state.get("wk").unwrap_or(&Value::Null),
            "xt":state.get("xt").unwrap_or(&Value::Null),
            "xh":state.get("xh").cloned().unwrap_or_else(|| json!({}))
        },
        "amount":earned_xp,
        "day":day
    }));

    let total_gems = 5 + if boss { 10 } else { 0 };
    let gems = gain_gems(&json!({
        "state":{
            "g":state.get("g").unwrap_or(&Value::Null),
            "c":state.get("c").cloned().unwrap_or_else(|| json!({}))
        },
        "amount":total_gems
    }));

    let mut patch = Map::new();
    let mut score_metadata = Value::Null;
    for key in ["xp", "wk", "xt", "xh"] {
        patch.insert(key.to_owned(), xp.get(key).cloned().unwrap_or(Value::Null));
    }
    patch.insert("g".to_owned(), gems.get("g").cloned().unwrap_or(Value::Null));
    patch.insert("c".to_owned(), gems.get("gem").map(|gem| {
        let mut counters = state.get("c").and_then(Value::as_object).cloned().unwrap_or_default();
        counters.insert("gem".to_owned(), gem.clone());
        Value::Object(counters)
    }).unwrap_or_else(|| state.get("c").cloned().unwrap_or_else(|| json!({}))));

    if practice {
        let hp = number(state.get("hp"));
        let max_hp = input.get("maxHp").map(|value| number(Some(value))).unwrap_or(5.0);
        patch.insert("hp".to_owned(), json!(js_min(max_hp, hp + 1.0)));
    } else {
        patch.insert("ls".to_owned(), json!(1));
        let mut progress = state.get("pl").and_then(Value::as_object).cloned().unwrap_or_default();
        if let Some(lesson_id) = input.get("lessonId") {
            progress.insert(js_property_key(lesson_id), json!(1));
        }
        patch.insert("pl".to_owned(), Value::Object(progress));

        let course_id = input.get("courseId").map(js_property_key).unwrap_or_default();
        let scores = state.get("sc").and_then(Value::as_object).cloned().unwrap_or_default();
        let previous = scores.get(&course_id).cloned().unwrap_or_else(|| json!(0));
        let lesson_score = input.get("lessonScore").cloned().unwrap_or_else(|| json!(10));
        let update = update_score(&json!({"score":previous,"amount":lesson_score}));
        let mut next_scores = scores;
        next_scores.insert(course_id, update["score"].clone());
        patch.insert("sc".to_owned(), Value::Object(next_scores));
        score_metadata = json!({
            "before":update["before"],
            "after":update["after"],
            "value":update["score"]
        });
    }

    if perfect {
        patch.insert("pf".to_owned(), json!(1));
    }

    json!({
        "patch":Value::Object(patch),
        "earnedXp":earned_xp,
        "totalGems":total_gems,
        "score":score_metadata
    })
}

#[cfg(test)]
mod lesson_settlement_tests {
    use super::settle_lesson;
    use serde_json::{json, Value};

    #[test]
    fn normal_lesson_settlement_applies_xp_gems_score_and_completion() {
        let result = settle_lesson(&json!({
            "state":{
                "xp":100,"wk":20,"xt":300,"xh":{"2027-01-01":10},
                "g":40,"c":{"gem":15},"hp":3,
                "pl":{"lesson-a":1},"sc":{"course-a":50}
            },
            "gain":45,"boss":false,"multiplier":false,
            "practice":false,"perfect":true,
            "lessonId":"lesson-b","courseId":"course-a",
            "lessonScore":10,"day":"2027-01-01","maxHp":5
        }));
        assert_eq!(result["earnedXp"],45.0);
        assert_eq!(result["totalGems"],5);
        assert_eq!(result["patch"]["xp"],145.0);
        assert_eq!(result["patch"]["wk"],65.0);
        assert_eq!(result["patch"]["xt"],345.0);
        assert_eq!(result["patch"]["xh"]["2027-01-01"],55.0);
        assert_eq!(result["patch"]["g"],45.0);
        assert_eq!(result["patch"]["c"]["gem"],20.0);
        assert_eq!(result["patch"]["pl"]["lesson-b"],1);
        assert_eq!(result["patch"]["sc"]["course-a"],60.0);
        assert_eq!(result["patch"]["ls"],1);
        assert_eq!(result["patch"]["pf"],1);
        assert_eq!(result["score"]["before"],2);
        assert_eq!(result["score"]["after"],2);
        assert_eq!(result["score"]["value"],60.0);
    }

    #[test]
    fn boss_bonus_and_active_multiplier_are_applied_before_xp_history() {
        let result = settle_lesson(&json!({
            "state":{"xp":0,"wk":0,"xt":0,"xh":{},"g":0,"c":{},"hp":5},
            "gain":30,"boss":true,"multiplier":true,
            "practice":false,"perfect":false,
            "lessonId":"boss-lesson","courseId":"course","lessonScore":10,
            "day":"2027-01-01","maxHp":5
        }));
        assert_eq!(result["earnedXp"],100.0);
        assert_eq!(result["totalGems"],15);
        assert_eq!(result["patch"]["xp"],100.0);
        assert_eq!(result["patch"]["g"],15.0);
        assert_eq!(result["patch"]["xh"]["2027-01-01"],100.0);
        assert_eq!(result["patch"]["pf"],Value::Null);
    }

    #[test]
    fn practice_settlement_heals_once_and_does_not_mark_a_course_lesson() {
        let result = settle_lesson(&json!({
            "state":{
                "xp":10,"wk":10,"xt":10,"xh":{},"g":8,"c":{"gem":2},
                "hp":4,"pl":{"lesson-a":1},"sc":{"course-a":50}
            },
            "gain":12,"boss":false,"multiplier":false,
            "practice":true,"perfect":false,
            "lessonId":"practice-lesson","courseId":"course-a",
            "lessonScore":10,"day":"2027-01-01","maxHp":5
        }));
        assert_eq!(result["patch"]["hp"],5.0);
        assert!(result["patch"].get("ls").is_none());
        assert!(result["patch"].get("pl").is_none());
        assert!(result["patch"].get("sc").is_none());
        assert_eq!(result["patch"]["xp"],22.0);
        assert_eq!(result["patch"]["g"],13.0);
    }
}

pub fn evaluate_skip_log(input: &Value) -> Value {
    let log = input.get("log").and_then(Value::as_array).cloned().unwrap_or_default();
    let total = input.get("total").map(|value| number(Some(value))).unwrap_or(0.0).max(0.0) as usize;
    let max_wrong = input.get("maxWrong").map(|value| number(Some(value))).unwrap_or(0.0).max(0.0) as usize;
    let wrong = log.iter().filter(|entry| !entry.get("ok").is_some_and(truthy)).count();
    let answered = log.len();
    let within_limit = wrong <= max_wrong;
    json!({
        "answered":answered,
        "total":total,
        "wrong":wrong,
        "correct":answered.saturating_sub(wrong),
        "canContinue":answered < total && within_limit,
        "passed":answered == total && within_limit
    })
}

#[cfg(test)]
mod skip_log_tests {
    use super::evaluate_skip_log;
    use serde_json::json;

    #[test]
    fn allows_more_questions_until_the_error_limit_is_reached() {
        let state = evaluate_skip_log(&json!({
            "log":[{"ok":true},{"ok":false}],
            "total":4,
            "maxWrong":1
        }));
        assert_eq!(state["answered"],2);
        assert_eq!(state["wrong"],1);
        assert_eq!(state["correct"],1);
        assert_eq!(state["canContinue"],true);
        assert_eq!(state["passed"],false);
    }

    #[test]
    fn passing_requires_all_questions_and_within_the_error_limit() {
        let passed = evaluate_skip_log(&json!({
            "log":[{"ok":true},{"ok":false},{"ok":true}],
            "total":3,
            "maxWrong":1
        }));
        assert_eq!(passed["passed"],true);
        assert_eq!(passed["canContinue"],false);
        assert_eq!(passed["correct"],2);

        let failed = evaluate_skip_log(&json!({
            "log":[{"ok":true},{"ok":false},{"ok":false}],
            "total":3,
            "maxWrong":1
        }));
        assert_eq!(failed["passed"],false);
        assert_eq!(failed["canContinue"],false);
        assert_eq!(failed["wrong"],2);
    }

    #[test]
    fn incomplete_log_cannot_pass_even_with_no_errors() {
        let state = evaluate_skip_log(&json!({
            "log":[{"ok":true}],
            "total":3,
            "maxWrong":1
        }));
        assert_eq!(state["passed"],false);
        assert_eq!(state["canContinue"],true);
    }
}

pub fn mark_lessons_done(input: &Value) -> Value {
    let state = input.get("state").unwrap_or(&Value::Null);
    let mut progress = state_object(state, "pl");
    let lessons = input
        .get("lessonIds")
        .and_then(Value::as_array)
        .cloned()
        .unwrap_or_default();
    let mut completed = 0usize;
    for lesson in lessons {
        let key = js_property_key(&lesson);
        if !progress.get(&key).is_some_and(truthy) {
            progress.insert(key, json!(1));
            completed += 1;
        }
    }

    let score = input.get("score").cloned().unwrap_or_else(|| json!(0));
    let lesson_score = input.get("lessonScore").cloned().unwrap_or_else(|| json!(10));
    let update = update_score(&json!({
        "score":score,
        "amount":number(Some(&lesson_score)) * completed as f64
    }));
    json!({
        "pl":Value::Object(progress),
        "score":update["score"],
        "before":update["before"],
        "after":update["after"],
        "completed":completed
    })
}

#[cfg(test)]
mod mark_lessons_tests {
    use super::mark_lessons_done;
    use serde_json::json;

    #[test]
    fn marks_only_new_lessons_and_rewards_their_score_once() {
        let result = mark_lessons_done(&json!({
            "state":{"pl":{"lesson-1":1,"lesson-3":1}},
            "lessonIds":["lesson-1","lesson-2","lesson-2","lesson-3","lesson-4"],
            "score":50,
            "lessonScore":10
        }));
        assert_eq!(result["completed"],2);
        assert_eq!(result["pl"]["lesson-1"],1);
        assert_eq!(result["pl"]["lesson-2"],1);
        assert_eq!(result["pl"]["lesson-3"],1);
        assert_eq!(result["pl"]["lesson-4"],1);
        assert_eq!(result["score"],70.0);
    }

    #[test]
    fn completing_no_new_lessons_does_not_add_score() {
        let result = mark_lessons_done(&json!({
            "state":{"pl":{"lesson-1":1}},
            "lessonIds":["lesson-1"],
            "score":100,
            "lessonScore":10
        }));
        assert_eq!(result["completed"],0);
        assert_eq!(result["score"],100.0);
    }
}


fn question_value_key(value: Option<&Value>) -> String {
    value.map(|item| serde_json::to_string(item).expect("question value must serialize"))
        .unwrap_or_else(|| "undefined".to_owned())
}

fn replacement_candidates(
    lesson_ids: &[Value],
    pools: &Value,
    used: &HashSet<String>,
    require_typed: bool,
) -> Vec<Value> {
    let mut candidates = Vec::new();
    for lesson in lesson_ids {
        let key = js_string(lesson);
        let Some(bank) = pools.get(&key).and_then(Value::as_array) else {
            continue;
        };
        for (index, exercise) in bank.iter().enumerate() {
            if used.contains(&question_value_key(exercise.get("q"))) {
                continue;
            }
            if require_typed && exercise.get("t").and_then(Value::as_str) != Some("type") {
                continue;
            }
            let mut selected = exercise.clone();
            if let Some(object) = selected.as_object_mut() {
                object.insert("_lessonId".to_owned(), json!(key));
                object.insert("_exerciseIndex".to_owned(), json!(index));
                object.insert("_exerciseId".to_owned(), json!(format!("{key}:{index}")));
            }
            candidates.push(selected);
        }
    }
    candidates
}

pub fn select_replacement_exercise(input: &Value) -> Value {
    let pools = input.get("pools").unwrap_or(&Value::Null);
    let boss = input.get("boss").is_some_and(truthy);
    let mut used = HashSet::<String>::new();

    for question in input.get("seen").and_then(Value::as_array).into_iter().flatten() {
        used.insert(question_value_key(Some(question)));
    }
    for exercise in input.get("session").and_then(Value::as_array).into_iter().flatten() {
        used.insert(question_value_key(exercise.get("q")));
    }

    let tiers = input.get("tiers").and_then(Value::as_array).cloned().unwrap_or_default();
    let mut candidates = Vec::new();
    for tier in &tiers {
        let Some(lesson_ids) = tier.as_array() else { continue };
        if boss {
            candidates = replacement_candidates(lesson_ids, pools, &used, true);
        }
        if candidates.is_empty() {
            candidates = replacement_candidates(lesson_ids, pools, &used, false);
        }
        if !candidates.is_empty() {
            break;
        }
    }

    if candidates.is_empty() {
        let fallback = input.get("fallbackLessonIds")
            .and_then(Value::as_array)
            .cloned()
            .unwrap_or_default();
        let current = question_value_key(input.get("currentQuestion"));
        for lesson in fallback {
            let key = js_string(&lesson);
            if let Some(bank) = pools.get(&key).and_then(Value::as_array) {
                for (index, exercise) in bank.iter().enumerate() {
                    if question_value_key(exercise.get("q")) == current {
                        continue;
                    }
                    let mut selected = exercise.clone();
                    if let Some(object) = selected.as_object_mut() {
                        object.insert("_lessonId".to_owned(), json!(key));
                        object.insert("_exerciseIndex".to_owned(), json!(index));
                        object.insert("_exerciseId".to_owned(), json!(format!("{key}:{index}")));
                    }
                    candidates.push(selected);
                }
            }
        }
    }

    if candidates.is_empty() {
        return Value::Null;
    }
    let seed = input.get("randomSeed").map(|value| number(Some(value))).unwrap_or(0.0);
    let bounded = if seed.is_finite() { seed.clamp(0.0, 0.999_999_999_999) } else { 0.0 };
    let index = (bounded * candidates.len() as f64).floor() as usize;
    candidates.get(index).cloned().unwrap_or(Value::Null)
}

#[cfg(test)]
mod replacement_exercise_tests {
    use super::select_replacement_exercise;
    use serde_json::json;

    #[test]
    fn boss_prefers_typed_question_in_the_highest_priority_tier() {
        let result = select_replacement_exercise(&json!({
            "boss":true,
            "tiers":[["unit"],["course"]],
            "fallbackLessonIds":["unit","course"],
            "pools":{
                "unit":[
                    {"q":"choice","t":"mc"},
                    {"q":"typed","t":"type"}
                ],
                "course":[{"q":"course-typed","t":"type"}]
            },
            "session":[{"q":"current"}],
            "seen":["current"],
            "currentQuestion":"current",
            "randomSeed":0.0
        }));
        assert_eq!(result["q"],"typed");
        assert_eq!(result["_lessonId"],"unit");
        assert_eq!(result["_exerciseIndex"],1);
        assert_eq!(result["_exerciseId"],"unit:1");
    }

    #[test]
    fn falls_back_to_other_types_in_a_tier_before_searching_a_lower_tier() {
        let result = select_replacement_exercise(&json!({
            "boss":true,
            "tiers":[["unit"],["course"]],
            "fallbackLessonIds":["unit","course"],
            "pools":{
                "unit":[{"q":"choice","t":"mc"}],
                "course":[{"q":"typed-course","t":"type"}]
            },
            "session":[{"q":"current"}],
            "seen":["current"],
            "currentQuestion":"current",
            "randomSeed":0.0
        }));
        assert_eq!(result["q"],"choice");
        assert_eq!(result["_lessonId"],"unit");
    }

    #[test]
    fn excludes_seen_and_session_questions_across_all_priority_tiers() {
        let result = select_replacement_exercise(&json!({
            "boss":false,
            "tiers":[["unit"],["course"]],
            "fallbackLessonIds":["unit","course"],
            "pools":{
                "unit":[{"q":"current","t":"mc"},{"q":"used","t":"mc"}],
                "course":[{"q":"fresh","t":"type"}]
            },
            "session":[{"q":"current"},{"q":"used"}],
            "seen":["already-seen"],
            "currentQuestion":"current",
            "randomSeed":0.0
        }));
        assert_eq!(result["q"],"fresh");
        assert_eq!(result["_lessonId"],"course");
    }

    #[test]
    fn fallback_reuses_previously_seen_questions_but_not_current_question() {
        let result = select_replacement_exercise(&json!({
            "boss":true,
            "tiers":[["unit"]],
            "fallbackLessonIds":["unit"],
            "pools":{"unit":[
                {"q":"current","t":"type"},
                {"q":"seen-before","t":"mc"}
            ]},
            "session":[{"q":"current"}],
            "seen":["current","seen-before"],
            "currentQuestion":"current",
            "randomSeed":0.0
        }));
        assert_eq!(result["q"],"seen-before");
        assert_eq!(result["_lessonId"],"unit");
        assert_eq!(result["_exerciseId"],"unit:1");
    }

    #[test]
    fn returns_null_when_no_replacement_exists() {
        let result = select_replacement_exercise(&json!({
            "boss":false,
            "tiers":[["unit"]],
            "fallbackLessonIds":["unit"],
            "pools":{"unit":[{"q":"current","t":"mc"}]},
            "session":[{"q":"current"}],
            "seen":["current"],
            "currentQuestion":"current",
            "randomSeed":0.0
        }));
        assert!(result.is_null());
    }
}




pub fn create_placement_plan(input: &Value) -> Value {
    let pools = input.get("pools").and_then(Value::as_array).cloned().unwrap_or_default();
    let limit = number(input.get("limit")).max(0.0).trunc() as usize;
    let mut state = field_number(input, "randomSeed").to_bits();
    if state == 0 { state = 0x9e37_79b9_7f4a_7c15; }
    let plan = pools.iter().map(|pool| {
        let mut values = pool.as_array().cloned().unwrap_or_default()
            .into_iter().map(|q| (random_unit(&mut state), q)).collect::<Vec<_>>();
        values.sort_by(|a,b| a.0.partial_cmp(&b.0).unwrap_or(std::cmp::Ordering::Equal));
        let mut seen = HashSet::<String>::new();
        values.into_iter().map(|(_,q)| q)
            .filter(|q| seen.insert(question_key(q))).take(limit).collect::<Vec<_>>()
    }).collect::<Vec<_>>();
    let counts = plan.iter().map(Vec::len).collect::<Vec<_>>();
    let total = counts.iter().sum::<usize>();
    json!({"plan":plan,"counts":counts,"total":total})
}

pub fn placement_progress(input: &Value) -> Value {
    let counts = input.get("counts").and_then(Value::as_array).cloned().unwrap_or_default();
    let log = input.get("log").and_then(Value::as_array).cloned().unwrap_or_default();
    let mut cursor = 0usize;
    for (unit, count_value) in counts.iter().enumerate() {
        let count = number(Some(count_value)).max(0.0).trunc() as usize;
        for question in 0..count {
            match log.get(cursor) {
                None => return json!({"finished":false,"passed":unit,"unit":unit,"question":question,"tag":unit}),
                Some(answer) if !truthy(answer.get("ok").unwrap_or(&Value::Null)) =>
                    return json!({"finished":true,"passed":unit,"failedAt":unit,"unit":null,"question":null,"tag":null}),
                Some(_) => cursor += 1
            }
        }
    }
    json!({"finished":true,"passed":counts.len(),"failedAt":null,"unit":null,"question":null,"tag":null})
}

pub fn placement_summary(input: &Value) -> Value {
    let units = input.get("units").and_then(Value::as_array).cloned().unwrap_or_default();
    let passed = (field_number(input, "passed").max(0.0) as usize).min(units.len());
    let mut lesson_ids = Vec::new();
    for unit in units.iter().take(passed) {
        if let Some(nodes) = unit.get("nodes").and_then(Value::as_array) {
            for node in nodes {
                if let Some(ids) = node.get("lessons").and_then(Value::as_array) {
                    lesson_ids.extend(ids.iter().cloned());
                } else if let Some(id) = node.get("lessonId") { lesson_ids.push(id.clone()); }
            }
        }
    }
    let (mood,title,message) = if passed == 0 {
        ("talk","Empezaremos desde el principio","Todavía no hay ninguna unidad aprobada, y está bien: vamos paso a paso.".to_owned())
    } else if let Some(next) = units.get(passed) {
        let previous = &units[passed-1];
        let previous_title = previous.get("title").and_then(Value::as_str).unwrap_or("");
        let next_number = next.get("n").map(js_string).unwrap_or_default();
        let next_section = next.get("section").map(js_string).unwrap_or_default();
        let next_title = next.get("title").and_then(Value::as_str).unwrap_or("");
        ("happy","¡Ya sabes bastante!",format!("Como ya dominas «{}», deberías empezar por la Unidad {}, Sección {}: {}.",previous_title,next_number,next_section,next_title))
    } else {
        ("happy","¡Dominas todo el programa!","Puedes repasar cuando quieras o retar a los jefes.".to_owned())
    };
    json!({"passed":passed,"mood":mood,"title":title,"text":message,"lessonIds":lesson_ids})
}

#[cfg(test)]
mod placement_tests {
    use super::{create_placement_plan, placement_progress, placement_summary};
    use serde_json::json;

    #[test]
    fn selects_unique_questions_per_unit() {
        let plan = create_placement_plan(&json!({
            "limit":2,"randomSeed":0.25,
            "pools":[[{"q":"a1"},{"q":"a2"},{"q":"a3"},{"q":"a1"}],[{"q":"b1"},{"q":"b2"},{"q":"b3"}]]
        }));
        assert_eq!(plan["counts"], json!([2,2]));
        assert_eq!(plan["total"], 4);
        assert_ne!(plan["plan"][0][0]["q"], plan["plan"][0][1]["q"]);
    }

    #[test]
    fn stops_at_first_failed_unit_and_advances_in_unit_order() {
        let counts = json!([2,2,2]);
        let next = placement_progress(&json!({"counts":counts,"log":[{"ok":true}]}));
        assert_eq!(next["finished"], false);
        assert_eq!(next["unit"], 0);
        assert_eq!(next["question"], 1);
        let failed = placement_progress(&json!({
            "counts":counts,"log":[{"ok":true},{"ok":true},{"ok":false},{"ok":true}]
        }));
        assert_eq!(failed["finished"], true);
        assert_eq!(failed["passed"], 1);
        assert_eq!(failed["failedAt"], 1);
    }

    #[test]
    fn summarizes_recommendation_and_completed_lesson_ids() {
        let units = json!([
            {"title":"Fundamentos","n":1,"section":"A","nodes":[{"lessons":["l1","l2"]},{"lessonId":"l3"}]},
            {"title":"Álgebra","n":2,"section":"B","nodes":[{"lessonId":"l4"}]}
        ]);
        let summary = placement_summary(&json!({"passed":1,"units":units}));
        assert_eq!(summary["title"], "¡Ya sabes bastante!");
        assert_eq!(summary["text"], "Como ya dominas «Fundamentos», deberías empezar por la Unidad 2, Sección B: Álgebra.");
        assert_eq!(summary["lessonIds"], json!(["l1","l2","l3"]));
        let all = placement_summary(&json!({"passed":2,"units":units}));
        assert_eq!(all["title"], "¡Dominas todo el programa!");
        assert_eq!(all["lessonIds"], json!(["l1","l2","l3","l4"]));
    }
}




/// Construye el set de práctica de emergencia (vidas incompletas): prioriza
/// las lecciones ya completadas; si no hay ninguna, toma las primeras tres
/// lecciones disponibles. Excluye ejercicios de código, mezcla y limita a N.
pub fn practice_heart_set(input: &Value) -> Value {
    let lesson_ids = input.get("lessonIds").and_then(Value::as_array).cloned().unwrap_or_default();
    let pools = input.get("pools").and_then(Value::as_array).cloned().unwrap_or_default();
    let completed = input.get("completed").unwrap_or(&Value::Null);
    let limit = number(input.get("limit")).max(0.0).trunc() as usize;
    let mut available = Vec::new();

    for (index, lesson_id) in lesson_ids.iter().enumerate() {
        let pool = pools.get(index).and_then(Value::as_array);
        if pool.is_some_and(|items| !items.is_empty()) {
            available.push((lesson_id.clone(), pool.unwrap().clone()));
        }
    }
    if available.is_empty() || limit == 0 {
        return Value::Array(Vec::new());
    }

    let done = available.iter()
        .filter(|(id, _)| completed.get(js_property_key(id)).is_some_and(truthy))
        .cloned()
        .collect::<Vec<_>>();
    let selected_lessons = if done.is_empty() {
        available.into_iter().take(3).collect::<Vec<_>>()
    } else {
        done
    };

    let mut state = field_number(input, "randomSeed").to_bits();
    if state == 0 { state = 0x9e37_79b9_7f4a_7c15; }
    let mut candidates = Vec::new();
    for (lesson_id, pool) in selected_lessons {
        for (exercise_index, exercise) in pool.into_iter().enumerate() {
            if exercise.get("t").and_then(Value::as_str) == Some("code") {
                continue;
            }
            let mut exercise = exercise;
            if let Some(object) = exercise.as_object_mut() {
                object.insert("_lessonId".to_owned(), lesson_id.clone());
                object.insert("_exerciseIndex".to_owned(), json!(exercise_index));
            }
            candidates.push((random_unit(&mut state), exercise));
        }
    }
    candidates.sort_by(|a,b| a.0.partial_cmp(&b.0).unwrap_or(std::cmp::Ordering::Equal));
    Value::Array(candidates.into_iter().take(limit).map(|(_,exercise)| exercise).collect())
}

#[cfg(test)]
mod practice_heart_set_tests {
    use super::practice_heart_set;
    use serde_json::json;

    #[test]
    fn prefers_completed_lessons_and_excludes_code_exercises() {
        let result = practice_heart_set(&json!({
            "lessonIds":["first","second","third"],
            "completed":{"second":true},
            "pools":[
                [{"q":"a","t":"mc"}],
                [{"q":"b","t":"code"},{"q":"c","t":"mc"},{"q":"d","t":"type"}],
                [{"q":"e","t":"mc"}]
            ],
            "limit":6,
            "randomSeed":0.3
        }));
        assert_eq!(result.as_array().unwrap().len(), 2);
        for exercise in result.as_array().unwrap() {
            assert_eq!(exercise["_lessonId"], "second");
            assert_ne!(exercise["t"], "code");
            assert!(exercise["_exerciseIndex"].is_number());
        }
    }

    #[test]
    fn falls_back_to_first_three_available_lessons_when_progress_is_empty() {
        let result = practice_heart_set(&json!({
            "lessonIds":["a","b","empty","d"],
            "completed":{},
            "pools":[
                [{"q":"a","t":"mc"}],
                [{"q":"b","t":"mc"}],
                [],
                [{"q":"d","t":"mc"}]
            ],
            "limit":6,
            "randomSeed":0.8
        }));
        let mut ids = result.as_array().unwrap().iter()
            .map(|item| item["_lessonId"].as_str().unwrap())
            .collect::<Vec<_>>();
        ids.sort();
        assert_eq!(ids, vec!["a","b","d"]);
    }
}


pub fn pick_questions(input: &Value) -> Value {
    let questions = input
        .get("questions")
        .and_then(Value::as_array)
        .cloned()
        .unwrap_or_default();
    let limit = number(input.get("limit"));
    let mut random_state = field_number(input, "randomSeed").to_bits();
    if random_state == 0 {
        random_state = 0x9e37_79b9_7f4a_7c15;
    }
    let mut shuffled = questions
        .into_iter()
        .map(|question| (random_unit(&mut random_state), question))
        .collect::<Vec<_>>();
    shuffled.sort_by(|left, right| {
        left.0
            .partial_cmp(&right.0)
            .unwrap_or(std::cmp::Ordering::Equal)
    });

    let unique = shuffled
        .into_iter()
        .map(|(_, question)| question)
        .scan(HashSet::<String>::new(), |seen, question| {
            Some((seen.insert(question_key(&question)), question))
        })
        .filter_map(|(is_new, question)| is_new.then_some(question))
        .collect::<Vec<_>>();
    let end = if limit.is_nan() || limit == 0.0 {
        0
    } else if limit.is_sign_negative() {
        (unique.len() as f64 + limit.trunc()).clamp(0.0, unique.len() as f64) as usize
    } else {
        limit.min(unique.len() as f64).trunc() as usize
    };
    Value::Array(unique.into_iter().take(end).collect())
}

fn question_key(question: &Value) -> String {
    question
        .get("q")
        .map(|value| serde_json::to_string(value).expect("question ID must serialize"))
        .unwrap_or_else(|| "undefined".to_owned())
}



/// Calcula las unidades previas pendientes, las lecciones que se marcarán
/// como completadas y el banco de preguntas para saltar a una sección.
pub fn section_skip_progress_plan(input: &Value) -> Value {
    let units = input.get("units").and_then(Value::as_array).cloned().unwrap_or_default();
    let pools = input.get("pools").and_then(Value::as_array).cloned().unwrap_or_default();
    let progress = input.get("progress").unwrap_or(&Value::Null);
    let mut skipped_indices = Vec::new();
    let mut lesson_ids = Vec::new();
    let mut selected_pools = Vec::new();

    for (index, unit) in units.iter().enumerate() {
        let nodes = unit.get("nodes").and_then(Value::as_array).cloned().unwrap_or_default();
        let mut unit_ids = Vec::new();
        let mut done = true;
        for node in &nodes {
            if let Some(ids) = node.get("lessons").and_then(Value::as_array) {
                for id in ids {
                    unit_ids.push(id.clone());
                    if !progress.get(js_property_key(id)).is_some_and(truthy) { done = false; }
                }
            } else if let Some(id) = node.get("lessonId") {
                unit_ids.push(id.clone());
                if !progress.get(js_property_key(id)).is_some_and(truthy) { done = false; }
            } else {
                done = false;
            }
        }
        if !done {
            skipped_indices.push(index);
            lesson_ids.extend(unit_ids);
            if let Some(pool) = pools.get(index) { selected_pools.push(pool.clone()); }
        }
    }

    let plan = section_skip_plan(&json!({
        "pools":selected_pools,
        "randomSeed":input.get("randomSeed").cloned().unwrap_or(json!(0.0))
    }));
    json!({
        "skippedIndices":skipped_indices,
        "lessonIds":lesson_ids,
        "list":plan["list"],
        "N":plan["N"],
        "maxWrong":plan["maxWrong"]
    })
}

#[cfg(test)]
mod section_skip_progress_tests {
    use super::section_skip_progress_plan;
    use serde_json::json;

    #[test]
    fn excludes_completed_units_and_returns_only_pending_lesson_ids() {
        let result = section_skip_progress_plan(&json!({
            "units":[
                {"nodes":[{"lessons":["done-a","done-b"]}]},
                {"nodes":[{"lessons":["todo-a","todo-b"]}]},
                {"nodes":[{"lessonId":"done-c"}]}
            ],
            "progress":{"done-a":true,"done-b":true,"todo-a":false,"todo-b":false,"done-c":true},
            "pools":[
                [{"q":"done-1"}],
                [{"q":"todo-1"},{"q":"todo-2"},{"q":"todo-3"}],
                [{"q":"done-2"}]
            ],
            "randomSeed":0.4
        }));
        assert_eq!(result["skippedIndices"], json!([1]));
        assert_eq!(result["lessonIds"], json!(["todo-a","todo-b"]));
        assert_eq!(result["N"], 3);
        assert_eq!(result["maxWrong"], 1);
        assert_eq!(result["list"].as_array().unwrap().len(), 3);
    }

    #[test]
    fn keeps_multiple_incomplete_units_in_nearest_first_order() {
        let result = section_skip_progress_plan(&json!({
            "units":[
                {"nodes":[{"lessonId":"a"}]},
                {"nodes":[{"lessonId":"b"}]},
                {"nodes":[{"lessonId":"c"}]}
            ],
            "progress":{"a":false,"b":false},
            "pools":[[{"q":"qa"}],[{"q":"qb"}],[{"q":"qc"}]],
            "randomSeed":0.1
        }));
        assert_eq!(result["skippedIndices"], json!([0,1,2]));
        assert_eq!(result["lessonIds"], json!(["a","b","c"]));
        assert_eq!(result["list"].as_array().unwrap().len(), 3);
    }
}


pub fn section_skip_plan(input: &Value) -> Value {
    let mut random_state = field_number(input, "randomSeed").to_bits();
    if random_state == 0 {
        random_state = 0x9e37_79b9_7f4a_7c15;
    }
    let mut pools = input
        .get("pools")
        .and_then(Value::as_array)
        .into_iter()
        .flatten()
        .filter_map(Value::as_array)
        .map(|questions| {
            let mut questions = questions
                .iter()
                .cloned()
                .map(|question| (random_unit(&mut random_state), question))
                .collect::<Vec<_>>();
            questions.sort_by(|left, right| {
                left.0
                    .partial_cmp(&right.0)
                    .unwrap_or(std::cmp::Ordering::Equal)
            });
            questions
                .into_iter()
                .map(|(_, question)| question)
                .collect::<std::collections::VecDeque<_>>()
        })
        .filter(|pool| !pool.is_empty())
        .collect::<Vec<_>>();
    pools.reverse();

    let target = 4_usize.max((pools.len() * 3).min(10));
    let mut seen = HashSet::new();
    let mut selected = Vec::new();
    while selected.len() < target && pools.iter().any(|pool| !pool.is_empty()) {
        for pool in &mut pools {
            while let Some(question) = pool.pop_front() {
                if seen.insert(question_key(&question)) {
                    selected.push(question);
                    break;
                }
            }
            if selected.len() >= target {
                break;
            }
        }
    }
    let count = selected.len();
    json!({
        "list":selected,
        "N":count,
        "maxWrong":1_usize.max(count / 5)
    })
}

pub fn normalize_code_output(value: &Value) -> String {
    let text = if value.is_null() {
        String::new()
    } else {
        js_string(value)
    };
    let normalized = text
        .replace('\r', "")
        .split('\n')
        .map(|line| line.trim_end_matches(js_whitespace))
        .collect::<Vec<_>>()
        .join("\n");
    trim_js_whitespace(&normalized).to_owned()
}

pub fn matches_code_output(output: &Value, expected: &Value) -> bool {
    let normalized = normalize_code_output(output);
    let expected = if expected.is_null() {
        String::new()
    } else {
        js_string(expected)
    };
    if normalized == expected {
        return true;
    }
    if expected.is_empty() {
        return false;
    }
    normalized.strip_suffix(&expected).is_some_and(|prefix| {
        prefix
            .trim_end_matches(js_whitespace)
            .chars()
            .last()
            .is_some_and(|character| matches!(character, ':' | '?'))
    })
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

fn js_object_key_count(value: Option<&Value>) -> usize {
    match value {
        Some(Value::Object(values)) => values.len(),
        Some(Value::Array(values)) => values.len(),
        Some(Value::String(value)) => value.encode_utf16().count(),
        _ => 0,
    }
}

fn js_object_values(value: Option<&Value>) -> Vec<Value> {
    match value {
        Some(Value::Object(values)) => values.values().cloned().collect(),
        Some(Value::Array(values)) => values.clone(),
        Some(Value::String(value)) => value
            .chars()
            .map(|character| json!(character.to_string()))
            .collect(),
        _ => Vec::new(),
    }
}

fn state_counter(state: &Value, key: &str) -> Value {
    state
        .get("c")
        .and_then(|counters| counters.get(key))
        .filter(|value| truthy(value))
        .cloned()
        .unwrap_or_else(|| json!(0))
}

fn state_number_or_zero(state: &Value, key: &str) -> f64 {
    state
        .get(key)
        .filter(|value| truthy(value))
        .map(|value| number(Some(value)))
        .unwrap_or(0.0)
}

pub fn initialize_local_state(input: &Value) -> Value {
    let mut state = Map::new();
    state.extend(
        json!({
            "wk":0,"wid":"","hp":5,"xp":0,"s":0,"bs":0,"g":0,"ls":0,"ai":0,"xt":0,
            "pf":0,"dt":"","last":"","cmb":0,"la":0
        })
        .as_object()
        .cloned()
        .expect("default scalar state must be an object"),
    );
    state.extend(
        json!({
            "c":{},"dc":{},"dq":{"done":{},"got":{}},"ach":{},"wr":{},"seen":{},
            "medals":{},"mc":null,"aseen":0,"cw":"","cm":"","me":null,"since":0
        })
        .as_object()
        .cloned()
        .expect("default progress state must be an object"),
    );
    state.extend(
        json!({
            "fol":null,"own":{},"prot":0,"mult":0,"bp":null,"pref":null,"pl":{},
            "eggs":{},"cr":"preescolar","xh":{},"sc":{},
            "learning":{"version":4,"events":[],"lessonStats":{},"programs":{},"updatedAt":null},
            "fr":[],"bl":[],"rp":[],"cl":null,"myclan":null
        })
        .as_object()
        .cloned()
        .expect("default auxiliary state must be an object"),
    );

    let serialized = input
        .get("serialized")
        .and_then(Value::as_str)
        .unwrap_or("");
    let (saved, invalid_serialized) = if serialized.is_empty() {
        (None, false)
    } else {
        match serde_json::from_str::<Value>(serialized) {
            Ok(Value::Object(saved)) => (Some(saved), false),
            Ok(_) | Err(_) => (None, true),
        }
    };
    if let Some(saved) = saved {
        state.extend(saved);
    }
    if !state.get("since").is_some_and(truthy) {
        state.insert(
            "since".into(),
            input.get("now").cloned().unwrap_or_else(|| json!(0)),
        );
    }
    json!({
        "state":Value::Object(state),
        "invalidSerialized":invalid_serialized
    })
}

pub fn achievement_stats(input: &Value) -> Value {
    let state = input.get("state").unwrap_or(&Value::Null);
    let week_values = js_object_values(state.get("wr").filter(|value| truthy(value)));
    let top5 = week_values
        .iter()
        .filter(|value| number(Some(value)) < 5.0)
        .count();
    let top3 = week_values
        .iter()
        .filter(|value| number(Some(value)) < 3.0)
        .count();
    let top1 = week_values
        .iter()
        .filter(|value| number(Some(value)) < 1.0)
        .count();
    let seconds = state_counter(state, "sec");
    let minutes = (number(Some(&seconds)) / 60.0).floor();
    let mut stats = Map::new();
    stats.insert(
        "egg".into(),
        json!(js_object_key_count(
            state.get("eggs").filter(|value| truthy(value))
        )),
    );
    for key in [
        "les", "path", "prac", "perf", "sprint", "bps", "ok", "ft", "retry", "fast",
    ] {
        stats.insert(key.into(), state_counter(state, key));
    }
    stats.insert("xp".into(), state.get("xp").cloned().unwrap_or(Value::Null));
    for key in ["bonus", "mxc", "bd", "bl", "bw"] {
        stats.insert(key.into(), state_counter(state, key));
    }
    stats.insert(
        "bs".into(),
        json!(js_max(
            state_number_or_zero(state, "bs"),
            state_number_or_zero(state, "s")
        )),
    );
    for key in ["days", "wkc", "mo"] {
        stats.insert(key.into(), state_counter(state, key));
    }
    stats.insert(
        "lg".into(),
        input
            .get("leagueIndex")
            .cloned()
            .unwrap_or_else(|| json!(0)),
    );
    stats.insert("top5".into(), json!(top5));
    stats.insert("top3".into(), json!(top3));
    stats.insert("top1".into(), json!(top1));
    for key in [
        "dq", "dqd", "chest", "mon", "gem", "bad", "zero", "refill", "ai",
    ] {
        stats.insert(key.into(), state_counter(state, key));
    }
    for key in ["t_mc", "t_type", "t_order", "t_slide"] {
        stats.insert(key.into(), state_counter(state, key));
    }
    stats.insert(
        "min".into(),
        if minutes.is_finite() {
            json!(minutes)
        } else {
            Value::Null
        },
    );
    for key in ["dawn", "night", "wknd", "mute"] {
        stats.insert(key.into(), state_counter(state, key));
    }
    stats.insert("ach".into(), json!(js_object_key_count(state.get("ach"))));
    Value::Object(stats)
}

fn achievement_search_key(value: &str) -> String {
    value
        .nfd()
        .filter(|character| !('\u{300}'..='\u{36f}').contains(character))
        .flat_map(char::to_lowercase)
        .collect()
}

fn achievement_completion(achievement: &Value, stats: &Value) -> f64 {
    let Some(key) = achievement
        .get("key")
        .filter(|value| truthy(value))
        .and_then(Value::as_str)
    else {
        return 0.0;
    };
    let value = number(stats.get(key));
    let target = number(achievement.get("n"));
    if value.is_nan() || target.is_nan() {
        f64::NAN
    } else {
        value.min(target) / target
    }
}

pub fn filter_achievements(input: &Value) -> Value {
    let catalog = input
        .get("catalog")
        .and_then(Value::as_array)
        .into_iter()
        .flatten()
        .collect::<Vec<_>>();
    let unlocked = input.get("unlocked").filter(|value| truthy(value));
    let stats = input.get("stats").unwrap_or(&Value::Null);
    let filters = input.get("filters").unwrap_or(&Value::Null);
    let category = filters.get("cat").and_then(Value::as_str).unwrap_or("all");
    let difficulty = number(filters.get("diff"));
    let status = filters
        .get("status")
        .and_then(Value::as_str)
        .unwrap_or("all");
    let sort = filters.get("sort").and_then(Value::as_str).unwrap_or("cat");
    let query = filters
        .get("q")
        .and_then(Value::as_str)
        .map(trim_js_whitespace)
        .unwrap_or_default();
    let needle = achievement_search_key(query);
    let is_unlocked = |achievement: &Value| {
        achievement
            .get("id")
            .and_then(Value::as_str)
            .and_then(|id| unlocked.and_then(|values| values.get(id)))
            .is_some_and(truthy)
    };

    let mut visible = catalog
        .into_iter()
        .filter(|achievement| {
            if category != "all" && achievement.get("cat").and_then(Value::as_str) != Some(category)
            {
                return false;
            }
            if difficulty >= 0.0 && number(achievement.get("d")) != difficulty {
                return false;
            }
            let unlocked = is_unlocked(achievement);
            if (status == "on" && !unlocked) || (status == "off" && unlocked) {
                return false;
            }
            if !needle.is_empty() {
                let secret = achievement.get("secret").is_some_and(truthy);
                let haystack = if unlocked || !secret {
                    format!(
                        "{} {}",
                        achievement
                            .get("name")
                            .and_then(Value::as_str)
                            .unwrap_or_default(),
                        achievement
                            .get("desc")
                            .and_then(Value::as_str)
                            .unwrap_or_default()
                    )
                } else {
                    String::new()
                };
                if !achievement_search_key(&haystack).contains(&needle) {
                    return false;
                }
            }
            true
        })
        .collect::<Vec<_>>();

    match sort {
        "diff" => visible.sort_by(|left, right| {
            number(left.get("d"))
                .partial_cmp(&number(right.get("d")))
                .unwrap_or(std::cmp::Ordering::Equal)
        }),
        "recent" => {
            visible.retain(|achievement| is_unlocked(achievement));
            visible.sort_by(|left, right| {
                let left_time = left
                    .get("id")
                    .and_then(Value::as_str)
                    .and_then(|id| unlocked.and_then(|values| values.get(id)));
                let right_time = right
                    .get("id")
                    .and_then(Value::as_str)
                    .and_then(|id| unlocked.and_then(|values| values.get(id)));
                number(right_time)
                    .partial_cmp(&number(left_time))
                    .unwrap_or(std::cmp::Ordering::Equal)
            });
        }
        "close" => {
            visible.retain(|achievement| {
                !is_unlocked(achievement) && !achievement.get("secret").is_some_and(truthy)
            });
            visible.sort_by(|left, right| {
                achievement_completion(right, stats)
                    .partial_cmp(&achievement_completion(left, stats))
                    .unwrap_or(std::cmp::Ordering::Equal)
            });
        }
        _ => {}
    }

    json!(visible.into_iter().cloned().collect::<Vec<_>>())
}

fn achievement_path<'a>(value: &'a Value, path: &str) -> Option<&'a Value> {
    path.split('.')
        .try_fold(value, |current, part| current.get(part))
}

fn achievement_condition_matches(
    rule: &Value,
    state: &Value,
    context: &Value,
    achievement_count: usize,
) -> bool {
    if let Some(all) = rule.get("all").and_then(Value::as_array) {
        return all.iter().all(|condition| {
            achievement_condition_matches(condition, state, context, achievement_count)
        });
    }
    if let Some(any) = rule.get("any").and_then(Value::as_array) {
        return any.iter().any(|condition| {
            achievement_condition_matches(condition, state, context, achievement_count)
        });
    }

    let mut matched = false;
    if let Some(event) = rule.get("event") {
        matched = true;
        if context.get("ev") != Some(event) {
            return false;
        }
    }
    for field in ["month", "day", "hour", "minute", "weekday"] {
        if let Some(expected) = rule.get(field) {
            matched = true;
            if context.get(field) != Some(expected) {
                return false;
            }
        }
    }
    if let Some(limit) = rule.get("minuteLt") {
        matched = true;
        let actual = number(context.get("minute"));
        let threshold = number(Some(limit));
        if !actual.is_finite() || !threshold.is_finite() || actual >= threshold {
            return false;
        }
    }
    if let Some(limit) = rule.get("msGt") {
        matched = true;
        let actual = number(context.get("ms"));
        let threshold = number(Some(limit));
        if !actual.is_finite() || !threshold.is_finite() || actual <= threshold {
            return false;
        }
    }

    if let Some(path) = rule.get("path").and_then(Value::as_str) {
        let value = achievement_path(state, path);
        if rule.get("truthy").and_then(Value::as_bool) == Some(true) {
            matched = true;
            if !value.is_some_and(truthy) {
                return false;
            }
        }
        if let Some(expected) = rule.get("gte") {
            matched = true;
            let actual = number(value);
            let threshold = number(Some(expected));
            if !actual.is_finite() || !threshold.is_finite() || actual < threshold {
                return false;
            }
        }
        if let Some(minimum) = rule.get("keysGte") {
            matched = true;
            let count = js_object_key_count(value);
            let threshold = if minimum.as_str() == Some("allButOne") {
                achievement_count.saturating_sub(1)
            } else {
                number(Some(minimum)).max(0.0) as usize
            };
            if count < threshold {
                return false;
            }
        }
    }

    matched
}

pub fn achievement_condition(input: &Value) -> Value {
    let rule = input.get("rule").unwrap_or(&Value::Null);
    let state = input.get("state").unwrap_or(&Value::Null);
    let context = input.get("context").unwrap_or(&Value::Null);
    let achievement_count = input
        .get("achievementCount")
        .and_then(Value::as_u64)
        .unwrap_or(0) as usize;
    json!(achievement_condition_matches(
        rule,
        state,
        context,
        achievement_count
    ))
}



/// Calcula valor, condición de desbloqueo y barra de progreso de un logro.
pub fn achievement_status(input: &Value) -> Value {
    let achievement = input.get("achievement").unwrap_or(&Value::Null);
    let state = input.get("state").unwrap_or(&Value::Null);
    let context = input.get("context").unwrap_or(&Value::Null);
    let count = input.get("achievementCount").and_then(Value::as_u64).unwrap_or(0) as usize;
    let stats = input.get("stats")
        .filter(|value| value.is_object())
        .cloned()
        .unwrap_or_else(|| achievement_stats(&json!({
            "state":state,
            "leagueIndex":input.get("leagueIndex").cloned().unwrap_or(json!(0))
        })));
    let key = achievement.get("key")
        .filter(|value| truthy(value))
        .and_then(Value::as_str);
    let value = key.map(|key| number(stats.get(key))).unwrap_or(0.0);
    let target = number(achievement.get("n"));
    let done = if let Some(rule) = achievement.get("rule").filter(|value| truthy(value)) {
        achievement_condition_matches(rule,state,context,count)
    } else {
        value >= target
    };
    let progress = if key.is_some() {
        json!({"v":js_min(value,target),"n":target})
    } else {
        Value::Null
    };
    json!({"value":value,"done":done,"progress":progress})
}

#[cfg(test)]
mod achievement_status_tests {
    use super::achievement_status;
    use serde_json::json;

    #[test]
    fn calculates_key_based_value_completion_and_progress() {
        let result = achievement_status(&json!({
            "achievement":{"key":"les","n":10},
            "stats":{"les":8},
            "state":{},
            "context":{}
        }));
        assert_eq!(result["value"], 8.0);
        assert_eq!(result["done"], false);
        assert_eq!(result["progress"], json!({"v":8.0,"n":10.0}));

        let complete = achievement_status(&json!({
            "achievement":{"key":"xp","n":20},
            "stats":{"xp":25},
            "state":{},
            "context":{}
        }));
        assert_eq!(complete["done"], true);
        assert_eq!(complete["progress"], json!({"v":20.0,"n":20.0}));
    }

    #[test]
    fn uses_special_rule_for_completion_without_changing_numeric_progress() {
        let result = achievement_status(&json!({
            "achievement":{
                "key":"les","n":10,
                "rule":{"path":"ach","keysGte":"allButOne"}
            },
            "stats":{"les":8},
            "state":{"ach":{"one":1,"two":1}},
            "context":{},
            "achievementCount":3
        }));
        assert_eq!(result["done"], true);
        assert_eq!(result["value"], 8.0);
        assert_eq!(result["progress"], json!({"v":8.0,"n":10.0}));
    }
}


pub fn evaluate_achievements(input: &Value) -> Value {
    let mut state = input
        .get("state")
        .and_then(Value::as_object)
        .cloned()
        .unwrap_or_default();
    let mut achievements = state
        .get("ach")
        .and_then(Value::as_object)
        .cloned()
        .unwrap_or_default();
    let catalog = input
        .get("achievements")
        .and_then(Value::as_array)
        .cloned()
        .unwrap_or_default();
    let gems = input
        .get("gems")
        .and_then(Value::as_array)
        .cloned()
        .unwrap_or_default();
    let context = input.get("context").unwrap_or(&Value::Null);
    let achievement_count = input
        .get("achievementCount")
        .and_then(Value::as_u64)
        .unwrap_or(catalog.len() as u64) as usize;
    let league_index = input
        .get("leagueIndex")
        .cloned()
        .unwrap_or_else(|| json!(0));
    let timestamp = input.get("now").cloned().unwrap_or(Value::Null);
    let mut fresh = Vec::new();

    for _ in 0..5 {
        let current_state = Value::Object(state.clone());
        let mut stats = achievement_stats(&json!({
            "state":current_state,
            "leagueIndex":league_index
        }));
        let mut unlocked_this_pass = false;
        for achievement in &catalog {
            let Some(id) = achievement.get("id").and_then(Value::as_str) else {
                continue;
            };
            if achievements.get(id).is_some_and(truthy) {
                continue;
            }
            let completed = if let Some(key) = achievement
                .get("key")
                .filter(|key| truthy(key))
                .and_then(Value::as_str)
            {
                number(stats.get(key)) >= number(achievement.get("n"))
            } else if let Some(rule) = achievement.get("rule") {
                achievement_condition_matches(
                    rule,
                    &Value::Object(state.clone()),
                    context,
                    achievement_count,
                )
            } else {
                false
            };
            if !completed {
                continue;
            }

            achievements.insert(id.to_owned(), timestamp.clone());
            state.insert("ach".to_owned(), Value::Object(achievements.clone()));
            let difficulty = achievement.get("d").and_then(Value::as_u64).unwrap_or(0) as usize;
            let reward = gems.get(difficulty).cloned().unwrap_or_else(|| json!(0));
            let updated_gems = gain_gems(&json!({
                "state":{
                    "g":state.get("g").cloned().unwrap_or(Value::Null),
                    "c":{"gem":state.get("c").and_then(|c|c.get("gem")).cloned().unwrap_or(Value::Null)}
                },
                "amount":reward
            }));
            state.insert("g".to_owned(), updated_gems["g"].clone());
            state
                .entry("c".to_owned())
                .or_insert_with(|| json!({}))
                .as_object_mut()
                .expect("achievement counters must be an object")
                .insert("gem".to_owned(), updated_gems["gem"].clone());

            if let Some(stats) = stats.as_object_mut() {
                let current_gems = stats
                    .get("gem")
                    .filter(|value| truthy(value))
                    .cloned()
                    .unwrap_or_else(|| json!(0));
                stats.insert("gem".to_owned(), js_add(&current_gems, &reward));
                stats.insert("ach".to_owned(), json!(number(stats.get("ach")) + 1.0));
            }
            fresh.push(json!(id));
            unlocked_this_pass = true;
        }
        if !unlocked_this_pass {
            break;
        }
    }

    state.insert("ach".to_owned(), Value::Object(achievements.clone()));
    json!({
        "ach":achievements,
        "g":state.get("g").cloned().unwrap_or(Value::Null),
        "gem":state.get("c").and_then(|c|c.get("gem")).cloned().unwrap_or(Value::Null),
        "fresh":fresh
    })
}

fn coach_percentage(value: Option<&Value>) -> Value {
    let percentage = (number(value).clamp(0.0, 1.0) * 100.0).round();
    if percentage.is_finite() {
        json!(percentage)
    } else {
        Value::Null
    }
}

fn js_utf16_slice(value: &str, length: usize) -> String {
    String::from_utf16_lossy(&value.encode_utf16().take(length).collect::<Vec<_>>())
}

pub fn coach_facts(input: &Value) -> Value {
    let summary = input.get("summary");
    let theory = input.get("theory");
    let topics = input
        .get("topics")
        .and_then(Value::as_array)
        .into_iter()
        .flatten()
        .take(6)
        .map(|topic| {
            let title = topic
                .get("title")
                .map(js_string)
                .unwrap_or_else(|| "undefined".to_owned());
            let trend = field_number(topic, "trend");
            let mut fact = Map::new();
            fact.insert("topic".into(), json!(js_utf16_slice(&title, 60)));
            fact.insert(
                "strengthPct".into(),
                coach_percentage(topic.get("strength")),
            );
            fact.insert(
                "firstTryPct".into(),
                coach_percentage(topic.get("firstTryRate")),
            );
            fact.insert(
                "trend".into(),
                json!(if trend > 0.15 {
                    "up"
                } else if trend < -0.15 {
                    "down"
                } else {
                    "flat"
                }),
            );
            fact.insert(
                "slowerThanUsual".into(),
                json!(field_number(topic, "fluency") < 0.5),
            );
            fact.insert(
                "needsReview".into(),
                json!(topic.get("due").is_some_and(truthy)),
            );
            if let Some(issue) = topic.get("weakness") {
                fact.insert("issue".into(), issue.clone());
            }
            if let Some(answers) = topic.get("evidence") {
                fact.insert("answers".into(), answers.clone());
            }
            Value::Object(fact)
        })
        .collect::<Vec<_>>();
    let mut facts = Map::new();
    for (source, target) in [
        ("retainedNow", "retainedNowPct"),
        ("retainedIn7", "retainedIn7DaysPct"),
    ] {
        let value = summary.and_then(|summary| summary.get(source));
        facts.insert(
            target.into(),
            if value.is_some_and(|value| !value.is_null()) {
                coach_percentage(value)
            } else {
                Value::Null
            },
        );
    }
    facts.insert(
        "lessonsDueForReview".into(),
        summary
            .and_then(|summary| summary.get("due"))
            .filter(|value| truthy(value))
            .cloned()
            .unwrap_or_else(|| json!(0)),
    );
    facts.insert(
        "theoryCardsDue".into(),
        theory
            .and_then(|theory| theory.get("due"))
            .cloned()
            .unwrap_or(Value::Null),
    );
    facts.insert(
        "theoryCardsNew".into(),
        theory
            .and_then(|theory| theory.get("fresh"))
            .cloned()
            .unwrap_or(Value::Null),
    );
    facts.insert("topics".into(), Value::Array(topics));
    Value::Object(facts)
}

fn js_interpolation(value: Option<&Value>) -> String {
    match value {
        Some(value) => js_string(value),
        None => "undefined".to_owned(),
    }
}

fn js_number_string(value: f64) -> String {
    if value.is_finite() && value.fract() == 0.0 {
        format!("{value:.0}")
    } else {
        value.to_string()
    }
}

fn coach_why(issue: &str) -> Option<&'static str> {
    match issue {
        "errors" => Some("fallas seguido al primer intento"),
        "forgetting" => Some("ya se te está olvidando"),
        "slow" => Some("aciertas, pero con mucho esfuerzo"),
        "hints" => Some("dependes de las pistas"),
        "declining" => Some("vas bajando últimamente"),
        "unsure" => Some("aún hay pocos datos: practica más"),
        _ => None,
    }
}

pub fn local_study_plan(facts: &Value) -> Value {
    let topics = facts
        .get("topics")
        .and_then(Value::as_array)
        .map(Vec::as_slice)
        .unwrap_or_default();
    let due = facts.get("theoryCardsDue");
    let fresh = facts.get("theoryCardsNew");
    if topics.is_empty() && !due.is_some_and(truthy) && !fresh.is_some_and(truthy) {
        return json!(
            "Completa algunas lecciones en Aprender y aquí aparecerá tu plan personalizado."
        );
    }

    let mut lines = Vec::new();
    if let Some(topic) = topics.first() {
        let title = js_interpolation(topic.get("topic"));
        let issue = js_interpolation(topic.get("issue"));
        let Some(why) = coach_why(&issue) else {
            return json!({"error":format!("No local coaching copy for issue '{issue}'")});
        };
        lines.push(format!(
            "Empieza por «{title}»: {why} (dominas ~{} %).",
            js_interpolation(topic.get("strengthPct"))
        ));
    }
    if let Some(topic) = topics.get(1) {
        lines.push(format!(
            "Después, «{}» (~{} %).",
            js_interpolation(topic.get("topic")),
            js_interpolation(topic.get("strengthPct"))
        ));
    }
    if due.is_some_and(truthy) {
        let count = js_interpolation(due);
        let plural = if due.and_then(Value::as_f64) == Some(1.0) {
            ""
        } else {
            "s"
        };
        lines.push(format!(
            "Repasa {count} tarjeta{plural} de teoría que ya tocan: son 3 minutos y fijan lo aprendido."
        ));
    } else if fresh.is_some_and(truthy) {
        let count = number(fresh).min(4.0);
        lines.push(format!(
            "Lee y recuerda {} tarjetas nuevas de teoría.",
            js_number_string(count)
        ));
    }
    let now = facts.get("retainedNowPct");
    let later = facts.get("retainedIn7DaysPct");
    if let (Some(now), Some(later)) = (
        now.filter(|value| !value.is_null()),
        later.filter(|value| !value.is_null()),
    ) {
        let now_number = number(Some(now));
        let later_number = number(Some(later));
        if now_number - later_number >= 8.0 {
            lines.push(format!(
                "Si hoy no repasas, tu retención bajaría de ~{} % a ~{} % en una semana.",
                js_interpolation(Some(now)),
                js_interpolation(Some(later))
            ));
        }
    }
    json!(lines
        .into_iter()
        .map(|line| format!("• {line}"))
        .collect::<Vec<_>>()
        .join("\n"))
}

pub fn rollover_state(input: &Value) -> Value {
    let state = input.get("state").unwrap_or(&Value::Null);
    let today = input.get("today").cloned().unwrap_or(Value::Null);
    let week = input.get("week").cloned().unwrap_or(Value::Null);
    let month = input.get("month").cloned().unwrap_or(Value::Null);
    let mut patch = Map::new();
    let mut medals = Map::new();
    let mut changed = false;
    let day_changed = state.get("dt") != Some(&today);

    patch.insert(
        "bs".into(),
        json!(js_max(
            state_number_or_zero(state, "bs"),
            state_number_or_zero(state, "s")
        )),
    );
    if day_changed {
        if state.get("last").is_some_and(truthy) {
            let gap = number(input.get("gapDays"));
            if gap > 1.0 {
                let need = gap - 1.0;
                let protection = state_number_or_zero(state, "prot");
                if protection >= need {
                    patch.insert("prot".into(), json!(protection - need));
                } else {
                    patch.insert("s".into(), json!(0));
                }
            }
        }
        patch.insert("dt".into(), today);
        patch.insert("xt".into(), json!(0));
        patch.insert("ls".into(), json!(0));
        patch.insert("ai".into(), json!(0));
        patch.insert("pf".into(), json!(0));
        patch.insert(
            "hp".into(),
            input.get("maxHp").cloned().unwrap_or_else(|| json!(5)),
        );
        patch.insert("dc".into(), json!({}));
        patch.insert("dq".into(), json!({"done":{},"got":{}}));
        changed = true;
    }

    if state.get("wid") != Some(&week) {
        patch.insert("wid".into(), week);
        changed = true;
    }

    let current_month = state.get("mc").filter(|value| truthy(value));
    let month_changed = current_month
        .and_then(|value| value.get("m"))
        .is_none_or(|saved_month| saved_month != &month);
    if month_changed {
        if let Some(previous) = current_month {
            let key = previous
                .get("m")
                .map(js_property_key)
                .unwrap_or_else(|| "undefined".to_owned());
            let mut medal = Map::new();
            medal.insert(
                "n".into(),
                previous.get("n").cloned().unwrap_or(Value::Null),
            );
            medal.insert(
                "goal".into(),
                previous.get("goal").cloned().unwrap_or(Value::Null),
            );
            medal.insert(
                "done".into(),
                json!(if previous.get("done").is_some_and(truthy) {
                    1
                } else {
                    0
                }),
            );
            medals.insert(key, Value::Object(medal));
        }
        patch.insert(
            "mc".into(),
            json!({
                "m":month,
                "n":0,
                "goal":input.get("daysInMonth").cloned().unwrap_or_else(||json!(0)),
                "done":0
            }),
        );
        changed = true;
    }

    json!({
        "patch":Value::Object(patch),
        "medals":Value::Object(medals),
        "changed":changed,
        "dayChanged":day_changed
    })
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

pub fn migrate_xp_history(input: &Value) -> Value {
    let state = input.get("state").unwrap_or(&Value::Null);
    let today = input
        .get("today")
        .and_then(Value::as_str)
        .unwrap_or_default();
    let cutoff = input
        .get("cutoff")
        .and_then(Value::as_str)
        .unwrap_or_default();
    let original = state.get("xh").and_then(Value::as_object);
    let mut history = original.cloned().unwrap_or_default();

    if state.get("xt").is_some_and(truthy) && !history.get(today).is_some_and(truthy) {
        history.insert(
            today.to_owned(),
            state.get("xt").cloned().unwrap_or(Value::Null),
        );
    }
    history.retain(|date, _| date.as_str() >= cutoff);

    json!({
        "history": Value::Object(history.clone()),
        "changed": original.is_none_or(|previous| previous != &history)
    })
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

fn json_number_or_null(value: f64) -> Value {
    if value.is_finite() {
        json!(value)
    } else {
        Value::Null
    }
}

fn number_or_zero(value: Option<&Value>) -> f64 {
    let value = number(value);
    if value.is_nan() || value == 0.0 {
        0.0
    } else {
        value
    }
}

fn optional_number(value: Option<&Value>) -> Value {
    let value = number_or_zero(value);
    if value == 0.0 {
        Value::Null
    } else {
        json_number_or_null(value)
    }
}

pub fn build_learning_event(input: &Value) -> Value {
    let kind = input.get("kind").and_then(Value::as_str).unwrap_or("");
    let course_id = input.get("courseId");
    let lesson_id = input.get("lessonId");
    if !matches!(kind, "answer" | "hint" | "lesson_completed")
        || !course_id.is_some_and(truthy)
        || !lesson_id.is_some_and(truthy)
    {
        return Value::Null;
    }

    let mut event = Map::new();
    event.insert(
        "eventId".to_owned(),
        input.get("eventId").cloned().unwrap_or(Value::Null),
    );
    event.insert(
        "at".to_owned(),
        input.get("at").cloned().unwrap_or(Value::Null),
    );
    event.insert("kind".to_owned(), json!(kind));
    event.insert("courseId".to_owned(), json!(clean_id(course_id)));
    event.insert("lessonId".to_owned(), json!(clean_id(lesson_id)));
    event.insert(
        "sessionId".to_owned(),
        json!(clean_id(input.get("sessionId"))),
    );

    if kind != "hint" {
        event.insert("unitId".to_owned(), json!(clean_id(input.get("unitId"))));
        event.insert(
            "unitNumber".to_owned(),
            optional_number(input.get("unitNumber")),
        );
        event.insert(
            "sectionId".to_owned(),
            json!(clean_id(input.get("sectionId"))),
        );
        event.insert(
            "sectionNumber".to_owned(),
            optional_number(input.get("sectionNumber")),
        );
        event.insert(
            "sectionTitle".to_owned(),
            json!(clean_id(input.get("sectionTitle"))),
        );
        event.insert(
            "subjectId".to_owned(),
            json!(clean_id(input.get("subjectId"))),
        );
        event.insert(
            "mode".to_owned(),
            json!(
                if input.get("mode").and_then(Value::as_str) == Some("practice") {
                    "practice"
                } else {
                    "lesson"
                }
            ),
        );
    }

    match kind {
        "answer" => {
            event.insert(
                "exerciseId".to_owned(),
                json!(clean_id(input.get("exerciseId"))),
            );
            event.insert(
                "correct".to_owned(),
                json!(input.get("correct").is_some_and(truthy)),
            );
            event.insert(
                "attemptNo".to_owned(),
                json_number_or_null(number_or_zero(input.get("attemptNo")).max(1.0)),
            );
            event.insert(
                "responseMs".to_owned(),
                json!(number_or_zero(input.get("responseMs")).clamp(0.0, 600_000.0)),
            );
            event.insert("type".to_owned(), json!(clean_id(input.get("type"))));
        }
        "lesson_completed" => {
            event.insert(
                "questionCount".to_owned(),
                json!(number_or_zero(input.get("questionCount")).max(0.0)),
            );
            event.insert(
                "firstTryCorrect".to_owned(),
                json!(number_or_zero(input.get("firstTryCorrect")).max(0.0)),
            );
            event.insert(
                "accuracy".to_owned(),
                json!(number_or_zero(input.get("accuracy")).clamp(0.0, 100.0)),
            );
            event.insert(
                "durationMs".to_owned(),
                json!(number_or_zero(input.get("durationMs")).clamp(0.0, 7_200_000.0)),
            );
        }
        _ => {}
    }
    Value::Object(event)
}

pub fn trim_learning_history(input: &Value) -> Value {
    let mut events = input
        .get("events")
        .and_then(Value::as_array)
        .cloned()
        .unwrap_or_default();
    if events.len() > 5_000 {
        let excess = events.len() - 5_000;
        events.drain(..excess);
    }
    Value::Array(events)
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

pub fn append_learning_event(input: &Value) -> Value {
    let mut event_input = input
        .get("event")
        .and_then(Value::as_object)
        .cloned()
        .unwrap_or_default();
    event_input.insert(
        "eventId".to_owned(),
        input.get("eventId").cloned().unwrap_or(Value::Null),
    );
    event_input.insert(
        "at".to_owned(),
        input.get("at").cloned().unwrap_or(Value::Null),
    );
    let saved = build_learning_event(&Value::Object(event_input));
    if saved.is_null() {
        return json!({
            "added":false,
            "event":Value::Null,
            "learning":input.get("learning").cloned().unwrap_or(Value::Null)
        });
    }

    let mut learning = input
        .get("learning")
        .and_then(Value::as_object)
        .cloned()
        .unwrap_or_else(|| {
            json!({
                "version":4,
                "events":[],
                "lessonStats":{},
                "programs":{},
                "updatedAt":Value::Null
            })
            .as_object()
            .cloned()
            .unwrap_or_default()
        });
    let mut events = learning
        .get("events")
        .and_then(Value::as_array)
        .cloned()
        .unwrap_or_default();
    let programs = learning
        .get("programs")
        .filter(|value| value.is_object())
        .cloned()
        .unwrap_or_else(|| json!({}));
    let lesson_stats_valid = learning.get("lessonStats").is_some_and(Value::is_object);
    let version = learning.get("version").and_then(Value::as_u64).unwrap_or(0);

    if version < 4 || !lesson_stats_valid {
        let had_program_rollups = programs.as_object().is_some_and(|values| !values.is_empty());
        let rebuilt = rebuild_learning_rollups(&json!({
            "events":events,
            "programs":programs,
            "now":field_number(input,"now"),
            "updateProgram":!had_program_rollups
        }));
        learning.insert("lessonStats".to_owned(), rebuilt["lessonStats"].clone());
        learning.insert("programs".to_owned(), rebuilt["programs"].clone());
        learning.insert("version".to_owned(), json!(4));
    }

    events.push(saved.clone());
    let trimmed = trim_learning_history(&json!({"events":events}));
    events = trimmed.as_array().cloned().unwrap_or_default();
    learning.insert("events".to_owned(), Value::Array(events));

    let course_id = clean_id(saved.get("courseId"));
    let lesson_id = clean_id(saved.get("lessonId"));
    if !course_id.is_empty() && !lesson_id.is_empty() {
        let key = format!("{course_id}::{lesson_id}");
        let lesson_stats = learning
            .get("lessonStats")
            .and_then(Value::as_object)
            .cloned()
            .unwrap_or_default();
        let programs = learning
            .get("programs")
            .and_then(Value::as_object)
            .cloned()
            .unwrap_or_default();
        let updated = apply_learning_event(&json!({
            "lesson":lesson_stats.get(&key).cloned().unwrap_or_else(empty_lesson_rollup),
            "program":programs.get(&course_id).cloned().unwrap_or_else(empty_program_rollup),
            "event":saved,
            "now":field_number(input,"now"),
            "updateProgram":true
        }));
        let mut next_lesson_stats = lesson_stats;
        next_lesson_stats.insert(key, updated["lesson"].clone());
        let mut next_programs = programs;
        next_programs.insert(course_id, updated["program"].clone());
        learning.insert("lessonStats".to_owned(), Value::Object(next_lesson_stats));
        learning.insert("programs".to_owned(), Value::Object(next_programs));
    }

    let at = saved.get("at").cloned().unwrap_or(Value::Null);
    learning.insert("updatedAt".to_owned(), at);
    json!({
        "added":true,
        "event":saved,
        "learning":Value::Object(learning)
    })
}

#[cfg(test)]
mod append_learning_event_tests {
    use super::append_learning_event;
    use serde_json::json;

    #[test]
    fn appends_validated_answer_events_and_updates_both_rollups() {
        let result = append_learning_event(&json!({
            "learning":null,
            "eventId":"evt-1",
            "at":1735750000000_i64,
            "now":1735750000000_i64,
            "event":{
                "kind":"answer","courseId":" course-one ","lessonId":"lesson-one",
                "sessionId":"session-one","exerciseId":"exercise-one","correct":true,
                "attemptNo":1,"responseMs":1200,"type":"mc","mode":"lesson",
                "unitId":"unit-one","unitNumber":2,"sectionId":"section-one",
                "sectionNumber":1,"sectionTitle":"Section","subjectId":"subject-one",
                "rawAnswer":"must-not-be-stored"
            }
        }));
        assert_eq!(result["added"],true);
        assert_eq!(result["event"]["eventId"],"evt-1");
        assert_eq!(result["event"]["courseId"]," course-one ");
        assert!(result["event"].get("rawAnswer").is_none());
        assert_eq!(result["learning"]["version"],4);
        assert_eq!(result["learning"]["events"].as_array().unwrap().len(),1);
        assert_eq!(result["learning"]["updatedAt"],1735750000000_i64);
        // clean_id truncates identifiers but intentionally preserves surrounding whitespace.
        assert_eq!(result["learning"]["lessonStats"][" course-one ::lesson-one"]["attempts"],1);
        assert_eq!(result["learning"]["lessonStats"][" course-one ::lesson-one"]["correct"],1);
        assert_eq!(result["learning"]["programs"][" course-one "]["attempts"],1);
        assert_eq!(result["learning"]["programs"][" course-one "]["correct"],1);
    }

    #[test]
    fn migrates_v3_rollups_without_double_counting_program_totals() {
        let previous_event = json!({
            "eventId":"old","at":1000,"kind":"answer",
            "courseId":"c","lessonId":"l","sessionId":"s",
            "exerciseId":"e","correct":true,"attemptNo":1,
            "responseMs":500,"type":"type","mode":"lesson"
        });
        let result = append_learning_event(&json!({
            "learning":{
                "version":3,
                "events":[previous_event],
                "programs":{"c":{"attempts":7,"correct":5,"wrong":2,"hints":0,"completedLessons":1,"lastAt":900}},
                "updatedAt":1000
            },
            "eventId":"new","at":2000,"now":2000,
            "event":{
                "kind":"answer","courseId":"c","lessonId":"l",
                "sessionId":"s2","exerciseId":"e2","correct":false,
                "attemptNo":1,"responseMs":800,"type":"type","mode":"practice"
            }
        }));
        assert_eq!(result["learning"]["version"],4);
        assert_eq!(result["learning"]["lessonStats"]["c::l"]["attempts"],2);
        assert_eq!(result["learning"]["programs"]["c"]["attempts"],8);
        assert_eq!(result["learning"]["programs"]["c"]["correct"],5);
        assert_eq!(result["learning"]["programs"]["c"]["wrong"],3);
    }

    #[test]
    fn trims_event_history_and_ignores_invalid_events() {
        let events: Vec<_> = (0..5000)
            .map(|index| json!({
                "eventId":format!("old-{index}"),"at":index,"kind":"answer",
                "courseId":"c","lessonId":"l","sessionId":"s",
                "exerciseId":"e","correct":true,"attemptNo":1,
                "responseMs":100,"type":"mc","mode":"lesson"
            }))
            .collect();
        let trimmed = append_learning_event(&json!({
            "learning":{"version":4,"events":events,"lessonStats":{},"programs":{}},
            "eventId":"latest","at":6000,"now":6000,
            "event":{"kind":"answer","courseId":"c","lessonId":"l","correct":true}
        }));
        assert_eq!(trimmed["learning"]["events"].as_array().unwrap().len(),5000);
        assert_eq!(trimmed["learning"]["events"][0]["eventId"],"old-1");
        assert_eq!(trimmed["learning"]["events"][4999]["eventId"],"latest");

        let invalid = append_learning_event(&json!({
            "learning":{"version":4,"events":[],"lessonStats":{},"programs":{}},
            "eventId":"invalid","at":7000,
            "event":{"kind":"unknown","courseId":"c","lessonId":"l"}
        }));
        assert_eq!(invalid["added"],false);
        assert_eq!(invalid["learning"]["events"].as_array().unwrap().len(),0);
    }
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


pub fn grade_lesson_answer(input: &Value) -> Value {
    if input.get("locked").is_some_and(truthy) {
        return json!({"accepted":false});
    }

    let exercise = input.get("exercise").unwrap_or(&Value::Null);
    let value = input.get("value").unwrap_or(&Value::Null);
    let good = grade_exercise(&json!({"exercise":exercise,"value":value}))
        .as_bool().unwrap_or(false);
    let state = input.get("state").cloned().unwrap_or_else(|| json!({}));
    let tries_value = input.get("tries").cloned().unwrap_or_else(|| json!(0));
    let tries = number(Some(&tries_value)).max(0.0);
    let first_try = !truthy(&tries_value);
    let response_ms = number(input.get("ms"));
    let practice = input.get("practice").is_some_and(truthy);
    let infinite = input.get("infinite").is_some_and(truthy);
    let exercise_type = exercise.get("t").cloned().unwrap_or(Value::Null);

    let hp_after = if good {
        number(state.get("hp"))
    } else {
        let current_hp = number(state.get("hp"));
        if practice || infinite { current_hp } else { js_max(0.0, current_hp - 1.0) }
    };
    let tracked = track_progress(&json!({
        "state":state,
        "action":if good {"right"} else {"wrong"},
        "type":exercise_type,
        "tries":tries_value,
        "ms":response_ms,
        "hp":hp_after
    }));
    let mut next_state = tracked.get("state").cloned().unwrap_or_else(|| json!({}));
    if let Some(object) = next_state.as_object_mut() {
        object.insert("hp".to_owned(), json!(hp_after));
    }

    let mut bonus = 0.0;
    let mut combo = next_state.get("cmb").cloned().unwrap_or_else(|| json!(0));
    let mut gain = 0.0;
    let mut next_tries = tries;
    let mut hint = Value::Null;
    let visible_hp;

    if good {
        bonus = tracked.get("result").and_then(|result| result.get("bonus"))
            .map(|value| number(Some(value))).unwrap_or(0.0);
        combo = tracked.get("result").and_then(|result| result.get("combo"))
            .cloned().unwrap_or(combo);
        gain = (if first_try { 10.0 } else { 5.0 }) + bonus;
        let gems = gain_gems(&json!({
            "state":{
                "g":next_state.get("g").cloned().unwrap_or(Value::Null),
                "c":next_state.get("c").cloned().unwrap_or_else(|| json!({}))
            },
            "amount":2
        }));
        if let Some(object) = next_state.as_object_mut() {
            object.insert("g".to_owned(), gems.get("g").cloned().unwrap_or(Value::Null));
            let counters = object.entry("c".to_owned()).or_insert_with(|| json!({}));
            if !counters.is_object() { *counters = json!({}); }
            if let Some(counters) = counters.as_object_mut() {
                counters.insert("gem".to_owned(), gems.get("gem").cloned().unwrap_or(Value::Null));
            }
        }
        visible_hp = hp_after;
    } else {
        next_tries += 1.0;
        hint = non_revealing_hint(&json!({"exercise":exercise,"failedAttempts":next_tries}));
        visible_hp = if practice { js_max(1.0, hp_after) } else { hp_after };
    }

    json!({
        "accepted":true,"good":good,"state":next_state,"tries":next_tries,
        "gain":gain,"bonus":bonus,"combo":combo,"firstTry":first_try,
        "fast":first_try && response_ms < 6_000.0,"hp":visible_hp,"hint":hint
    })
}

#[cfg(test)]
mod lesson_answer_tests {
    use super::grade_lesson_answer;
    use serde_json::json;

    #[test]
    fn correct_first_answer_updates_combo_xp_gems_and_progress_in_rust() {
        let result = grade_lesson_answer(&json!({
            "exercise":{"t":"mc","q":"Choose","a":1},"value":1,"tries":0,"ms":1200,
            "practice":false,"infinite":false,
            "state":{"hp":3,"g":10,"c":{"gem":4},"dc":{},"cmb":2,"la":0,"seen":{}}
        }));
        assert_eq!(result["accepted"],true);
        assert_eq!(result["good"],true);
        assert_eq!(result["gain"].as_f64(),Some(13.0));
        assert_eq!(result["bonus"].as_f64(),Some(3.0));
        assert_eq!(result["combo"].as_f64(),Some(3.0));
        assert_eq!(result["firstTry"],true);
        assert_eq!(result["fast"],true);
        assert_eq!(result["state"]["g"].as_f64(),Some(12.0));
        assert_eq!(result["state"]["c"]["gem"].as_f64(),Some(6.0));
        assert_eq!(result["state"]["c"]["ok"].as_f64(),Some(1.0));
        assert_eq!(result["state"]["dc"]["ft"].as_f64(),Some(1.0));
        assert_eq!(result["state"]["hp"].as_f64(),Some(3.0));
    }

    #[test]
    fn wrong_answer_updates_lives_counters_and_returns_a_safe_hint() {
        let result = grade_lesson_answer(&json!({
            "exercise":{"t":"type","a":["42"],"why":"La respuesta es 42."},
            "value":"incorrecto","tries":0,"ms":9000,"practice":false,"infinite":false,
            "state":{"hp":2,"g":0,"c":{},"dc":{},"cmb":2}
        }));
        assert_eq!(result["good"],false);
        assert_eq!(result["tries"].as_f64(),Some(1.0));
        assert_eq!(result["hp"].as_f64(),Some(1.0));
        assert_eq!(result["state"]["hp"].as_f64(),Some(1.0));
        assert_eq!(result["state"]["c"]["bad"].as_f64(),Some(1.0));
        assert!(!result["hint"].as_str().unwrap().contains("42"));
        assert!(!result["hint"].as_str().unwrap().contains("La respuesta"));
    }

    #[test]
    fn practice_and_infinite_health_rules_remain_compatible() {
        let practice = grade_lesson_answer(&json!({
            "exercise":{"t":"mc","a":0},"value":1,"tries":0,"ms":1000,
            "practice":true,"infinite":false,"state":{"hp":0,"g":0,"c":{},"dc":{}}
        }));
        assert_eq!(practice["good"],false);
        assert_eq!(practice["state"]["hp"].as_f64(),Some(0.0));
        assert_eq!(practice["hp"].as_f64(),Some(1.0));

        let elite = grade_lesson_answer(&json!({
            "exercise":{"t":"mc","a":0},"value":1,"tries":0,"ms":1000,
            "practice":false,"infinite":true,"state":{"hp":2,"g":0,"c":{},"dc":{}}
        }));
        assert_eq!(elite["state"]["hp"].as_f64(),Some(2.0));
        assert_eq!(elite["hp"].as_f64(),Some(2.0));
    }

    #[test]
    fn locked_answers_are_ignored_without_changing_state() {
        let result = grade_lesson_answer(&json!({
            "locked":true,"exercise":{"t":"mc","a":1},"value":1,
            "state":{"hp":2,"c":{}}
        }));
        assert_eq!(result,json!({"accepted":false}));
    }
}



pub fn aggregate_lesson_completion(input: &Value) -> Value {
    let exercises = input.get("exercises").and_then(Value::as_array).cloned().unwrap_or_default();
    let bad = input.get("bad").and_then(Value::as_array).cloned().unwrap_or_default();
    let bad_indices = bad.iter().filter_map(Value::as_u64).map(|index| index as usize).collect::<HashSet<_>>();
    let default_lesson = input.get("lessonId").map(js_string).unwrap_or_default();
    let durations = input.get("durationMs").and_then(Value::as_object);
    let mut indices = HashMap::<String, usize>::new();
    let mut groups = Vec::<(String, usize, usize, f64)>::new();

    for (index, exercise) in exercises.iter().enumerate() {
        let lesson_id = exercise.get("_lessonId")
            .and_then(Value::as_str)
            .filter(|value| !value.is_empty())
            .unwrap_or(&default_lesson)
            .to_owned();
        let group_index = *indices.entry(lesson_id.clone()).or_insert_with(|| {
            groups.push((lesson_id.clone(), 0, 0, 0.0));
            groups.len() - 1
        });
        let group = &mut groups[group_index];
        group.1 += 1;
        if !bad_indices.contains(&index) {
            group.2 += 1;
        }
        group.3 = durations
            .and_then(|values| values.get(&lesson_id))
            .map(|value| number(Some(value)))
            .filter(|value| value.is_finite())
            .unwrap_or(0.0);
    }

    json!(groups.into_iter().map(|(lesson_id,count,first_try_correct,duration_ms)| {
        json!({"lessonId":lesson_id,"count":count,"firstTryCorrect":first_try_correct,"durationMs":duration_ms})
    }).collect::<Vec<_>>())
}

#[cfg(test)]
mod lesson_completion_aggregate_tests {
    use super::aggregate_lesson_completion;
    use serde_json::json;

    #[test]
    fn groups_mixed_practice_exercises_by_original_lesson_in_stable_order() {
        let result = aggregate_lesson_completion(&json!({
            "lessonId":"fallback",
            "exercises":[
                {"_lessonId":"lesson-a"},
                {"_lessonId":"lesson-b"},
                {"_lessonId":"lesson-a"},
                {}
            ],
            "bad":[1,3],
            "durationMs":{"lesson-a":3400,"lesson-b":500,"fallback":900}
        }));
        assert_eq!(result.as_array().unwrap().len(),3);
        assert_eq!(result[0]["lessonId"],"lesson-a");
        assert_eq!(result[0]["count"],2);
        assert_eq!(result[0]["firstTryCorrect"],2);
        assert_eq!(result[0]["durationMs"].as_f64(),Some(3400.0));
        assert_eq!(result[1]["lessonId"],"lesson-b");
        assert_eq!(result[1]["count"],1);
        assert_eq!(result[1]["firstTryCorrect"],0);
        assert_eq!(result[2]["lessonId"],"fallback");
        assert_eq!(result[2]["firstTryCorrect"],0);
    }

    #[test]
    fn empty_sessions_produce_no_completion_groups() {
        assert_eq!(
            aggregate_lesson_completion(&json!({"exercises":[],"bad":[],"durationMs":{}})),
            json!([])
        );
    }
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
    requested_count(input, "limit", default)
}

fn requested_count(input: &Value, key: &str, default: f64) -> usize {
    let value = input
        .get(key)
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

pub fn course_outline(input: &Value) -> Value {
    let course = input.get("course").unwrap_or(&Value::Null);
    let mut lesson_ids = Vec::new();
    let mut locations = Vec::new();
    let mut seen = HashSet::new();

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
            let ids = match node.get("lessons") {
                Some(Value::Array(ids)) => ids.clone(),
                _ => vec![node.get("lessonId").cloned().unwrap_or(Value::Null)],
            };
            let count = ids.len();
            for (index, lesson_id) in ids.iter().enumerate() {
                if !truthy(lesson_id) || !seen.insert(id_key(lesson_id)) {
                    continue;
                }
                let suffix = if count > 1 {
                    format!(" · Lección {} de {count}", index + 1)
                } else {
                    String::new()
                };
                let title = node
                    .get("title")
                    .filter(|value| truthy(value))
                    .or_else(|| unit.get("title"))
                    .map(js_property_key)
                    .unwrap_or_default();
                let subject_id = unit
                    .get("subjectId")
                    .filter(|value| truthy(value))
                    .or_else(|| unit.get("id"))
                    .cloned()
                    .unwrap_or(Value::Null);
                let subject_name = unit
                    .get("subjectName")
                    .filter(|value| truthy(value))
                    .or_else(|| unit.get("subjectId").filter(|value| truthy(value)))
                    .or_else(|| course.get("name").filter(|value| truthy(value)))
                    .map(js_property_key)
                    .unwrap_or_default();
                let mut location = Map::new();
                location.insert("lessonId".to_owned(), lesson_id.clone());
                location.insert(
                    "unitId".to_owned(),
                    unit.get("id").cloned().unwrap_or(Value::Null),
                );
                for key in ["n", "section", "title"] {
                    if let Some(value) = unit.get(key) {
                        let output_key = match key {
                            "n" => "unitNumber",
                            "section" => "sectionNumber",
                            _ => "sectionTitle",
                        };
                        location.insert(output_key.to_owned(), value.clone());
                    }
                }
                location.insert("subjectId".to_owned(), subject_id);
                location.insert("subjectName".to_owned(), json!(subject_name));
                location.insert(
                    "nodeId".to_owned(),
                    node.get("id").cloned().unwrap_or(Value::Null),
                );
                location.insert("title".to_owned(), json!(format!("{title}{suffix}")));
                location.insert("index".to_owned(), json!(index + 1));
                location.insert("nodeLessonCount".to_owned(), json!(count));
                lesson_ids.push(lesson_id.clone());
                locations.push(Value::Object(location));
            }
        }
    }
    json!({ "lessonIds": lesson_ids, "locations": locations })
}

fn revision_cell(value: Option<&Value>) -> String {
    value
        .map(js_string)
        .unwrap_or_else(|| "undefined".to_owned())
        .replace('|', "\\|")
        .replace('\n', " ")
}

pub fn revision_unit_3_report(input: &Value) -> Value {
    let course = input
        .get("courses")
        .and_then(Value::as_array)
        .and_then(|courses| {
            courses.iter().find(|course| {
                course.get("id").and_then(Value::as_str) == Some("ingenieria-computacion")
            })
        });
    let Some(course) = course else {
        return json!({"error":"No se encontró el programa de Ingeniería en Computación."});
    };
    let Some(lessons) = input.get("lessons").and_then(Value::as_object) else {
        return json!({"error":"No se encontró el banco de lecciones."});
    };

    let mut markdown = String::from(
        "# Revisión docente · Unidad 3: El ingeniero y su entorno socioeconómico\n\n\
         Generado automáticamente con `node scripts-revision-unidad-3.mjs`. Cada fila: pregunta · respuesta correcta · justificación mostrada al estudiante.\n\
         Los retos «profundidad» y «contraintuitivo» se generan con variaciones numéricas; aquí se muestra una instancia. Marca ✔ lo revisado y anota correcciones.\n\n",
    );
    let mut question_count = 0;
    for unit in course
        .get("units")
        .and_then(Value::as_array)
        .into_iter()
        .flatten()
        .filter(|unit| unit.get("n").and_then(Value::as_i64) == Some(3))
    {
        markdown.push_str(&format!(
            "## Sección {} · {}\n_{}_\n\n",
            revision_cell(unit.get("section")),
            revision_cell(unit.get("title")),
            revision_cell(unit.get("place"))
        ));
        for node in unit
            .get("nodes")
            .and_then(Value::as_array)
            .into_iter()
            .flatten()
        {
            let ids = match node.get("lessons").filter(|value| truthy(value)) {
                Some(Value::Array(ids)) => ids.clone(),
                Some(_) => {
                    return json!({"error":"Los identificadores de lecciones deben ser una lista."})
                }
                None => vec![node.get("lessonId").cloned().unwrap_or(Value::Null)],
            };
            for id in &ids {
                let id_key = js_string(id);
                let Some(exercises) = lessons.get(&id_key).and_then(Value::as_array) else {
                    return json!({"error":format!("No se encontró el banco de ejercicios «{id_key}».")});
                };
                markdown.push_str(&format!(
                    "### {} · banco `{id_key}`\n\n| ✔ | Pregunta | Respuesta | Justificación |\n|---|---|---|---|\n",
                    revision_cell(node.get("title"))
                ));
                for exercise in exercises {
                    question_count += 1;
                    let answer = if exercise.get("t").and_then(Value::as_str) == Some("mc") {
                        exercise
                            .get("o")
                            .and_then(Value::as_array)
                            .and_then(|options| {
                                exercise
                                    .get("a")
                                    .and_then(Value::as_u64)
                                    .and_then(|index| options.get(index as usize))
                            })
                            .map(js_string)
                            .unwrap_or_else(|| "undefined".to_owned())
                    } else {
                        let Some(parts) = exercise.get("a").and_then(Value::as_array) else {
                            return json!({"error":format!("Respuesta inválida en «{id_key}».")});
                        };
                        parts.iter().map(js_string).collect::<Vec<_>>().join(" / ")
                    };
                    let challenge = exercise
                        .get("challengeKind")
                        .filter(|value| truthy(value))
                        .map(|value| format!(" _(reto {})_", js_string(value)))
                        .unwrap_or_default();
                    markdown.push_str(&format!(
                        "| ☐ | {}{challenge} | {} | {} |\n",
                        revision_cell(exercise.get("q")),
                        revision_cell(Some(&json!(answer))),
                        revision_cell(exercise.get("why"))
                    ));
                }
                markdown.push('\n');
            }
        }
    }
    markdown.push_str(&format!(
        "\n_Total de preguntas listadas: {question_count}._\n"
    ));
    json!({"markdown":markdown,"questionCount":question_count})
}

fn fresh_theory_card() -> Value {
    json!({"ef":2.3,"n":0,"ivl":0,"due":0,"lapses":0,"last":0})
}

pub fn theory_card(exercise: &Value) -> Value {
    let why = exercise
        .get("why")
        .filter(|value| truthy(value))
        .map(js_string)
        .unwrap_or_default();
    let question = exercise
        .get("q")
        .filter(|value| truthy(value))
        .map(js_string)
        .unwrap_or_default();
    let why = trim_js_whitespace(&why);
    let question = trim_js_whitespace(&question);
    if why.is_empty() || question.is_empty() {
        return Value::Null;
    }

    let answer = match exercise.get("t").and_then(Value::as_str) {
        Some("mc") => {
            let options = exercise.get("o").and_then(Value::as_array);
            let index = match exercise.get("a") {
                Some(Value::Number(value)) => value.as_u64().map(|index| index as usize),
                Some(Value::String(value)) => value.parse::<usize>().ok(),
                _ => None,
            };
            options
                .and_then(|options| index.and_then(|index| options.get(index)))
                .filter(|answer| !answer.is_null())
                .map(js_string)
        }
        Some("type") => exercise
            .get("a")
            .and_then(Value::as_array)
            .and_then(|answers| answers.first())
            .map(js_string),
        Some("order") => exercise.get("s").and_then(Value::as_array).map(|steps| {
            steps
                .iter()
                .map(|step| {
                    if step.is_null() {
                        String::new()
                    } else {
                        js_string(step)
                    }
                })
                .collect::<Vec<_>>()
                .join(" → ")
        }),
        _ => None,
    };
    answer.map_or(
        Value::Null,
        |answer| json!({"front":question,"answer":answer,"why":why}),
    )
}



/// Avanza el estado local de una sesión de tarjetas de teoría.
/// Una tarjeta con grado 1 vuelve al final una sola vez; en el siguiente fallo
/// de esa misma tarjeta se cuenta como completada para evitar un bucle infinito.
pub fn grade_theory_session(input: &Value) -> Value {
    let mut queue = input.get("queue").and_then(Value::as_array).cloned().unwrap_or_default();
    let mut done = field_number(input, "done");
    let mut again = input.get("again").and_then(Value::as_array).cloned().unwrap_or_default();
    let mut counts = input.get("counts").and_then(Value::as_object).cloned().unwrap_or_default();
    let grade = field_number(input, "grade").trunc() as i64;

    if queue.is_empty() {
        return json!({
            "queue":queue,"done":done,"again":again,"counts":counts,
            "repeated":counts.get("1").cloned().unwrap_or_else(||json!(0)),
            "card":Value::Null
        });
    }

    let card = queue.remove(0);
    let grade_key = grade.to_string();
    let previous_count = number(counts.get(&grade_key));
    counts.insert(grade_key, json!(previous_count + 1.0));

    let card_id = card.get("id").cloned().unwrap_or(Value::Null);
    let was_repeated = again.iter().any(|id| id == &card_id);
    if grade == 1 && !was_repeated {
        again.push(card_id);
        queue.push(card.clone());
    } else {
        done += 1.0;
    }

    json!({
        "queue":queue,
        "done":done,
        "again":again,
        "counts":counts,
        "repeated":counts.get("1").cloned().unwrap_or_else(||json!(0)),
        "card":card
    })
}

#[cfg(test)]
mod theory_session_tests {
    use super::grade_theory_session;
    use serde_json::json;

    #[test]
    fn repeats_a_card_once_after_grade_one_and_then_completes_it() {
        let initial = json!({
            "queue":[{"id":"a"},{"id":"b"}],
            "done":0,
            "again":[],
            "counts":{"1":0,"2":0,"3":0,"4":0},
            "grade":1
        });
        let first = grade_theory_session(&initial);
        assert_eq!(first["card"]["id"],"a");
        assert_eq!(first["queue"],json!([{"id":"b"},{"id":"a"}]));
        assert_eq!(first["done"].as_f64(),Some(0.0));
        assert_eq!(first["again"],json!(["a"]));
        assert_eq!(first["repeated"].as_f64(),Some(1.0));

        let second = grade_theory_session(&json!({
            "queue":first["queue"],"done":first["done"],"again":first["again"],
            "counts":first["counts"],"grade":4
        }));
        assert_eq!(second["card"]["id"],"b");
        assert_eq!(second["done"].as_f64(),Some(1.0));
        assert_eq!(second["queue"],json!([{"id":"a"}]));

        let third = grade_theory_session(&json!({
            "queue":second["queue"],"done":second["done"],"again":second["again"],
            "counts":second["counts"],"grade":1
        }));
        assert_eq!(third["card"]["id"],"a");
        assert_eq!(third["queue"],json!([]));
        assert_eq!(third["done"].as_f64(),Some(2.0));
        assert_eq!(third["again"],json!(["a"]));
        assert_eq!(third["repeated"].as_f64(),Some(2.0));
    }

    #[test]
    fn empty_queue_does_not_increment_counts_or_completed_cards() {
        let result = grade_theory_session(&json!({
            "queue":[],"done":3,"again":[],"counts":{"1":2},"grade":1
        }));
        assert_eq!(result["done"].as_f64(),Some(3.0));
        assert_eq!(result["counts"]["1"],2);
        assert_eq!(result["card"],serde_json::Value::Null);
    }
}


pub fn review_theory_card(input: &Value) -> Value {
    let mut card = fresh_theory_card().as_object().cloned().unwrap_or_default();
    if let Some(overrides) = input.get("card").and_then(Value::as_object) {
        card.extend(overrides.clone());
    }

    let grade = field_number(input, "grade");
    let now = input
        .get("now")
        .map(|value| number(Some(value)))
        .unwrap_or(0.0);
    let mut ef = field_number(&Value::Object(card.clone()), "ef");
    let mut n = field_number(&Value::Object(card.clone()), "n");
    let mut interval = field_number(&Value::Object(card.clone()), "ivl");
    let mut lapses = field_number(&Value::Object(card.clone()), "lapses");

    if grade <= 1.0 {
        n = 0.0;
        interval = 0.0;
        lapses += 1.0;
        ef = js_max(1.3, ef - 0.2);
        card.insert("due".into(), json!(now + 10.0 * 60_000.0));
    } else {
        n += 1.0;
        interval = if n == 1.0 {
            if grade == 4.0 {
                3.0
            } else {
                1.0
            }
        } else if n == 2.0 {
            if grade == 4.0 {
                7.0
            } else {
                3.0
            }
        } else {
            let multiplier = if grade == 2.0 {
                0.8
            } else if grade == 4.0 {
                1.3
            } else {
                1.0
            };
            js_max(1.0, (interval * ef * multiplier).round())
        };
        ef = js_min(
            2.8,
            js_max(
                1.3,
                ef + if grade == 2.0 {
                    -0.15
                } else if grade == 4.0 {
                    0.1
                } else {
                    0.0
                },
            ),
        );
        card.insert("due".into(), json!(now + interval * 86_400_000.0));
    }
    card.insert("ef".into(), json!(ef));
    card.insert("n".into(), json!(n));
    card.insert("ivl".into(), json!(interval));
    card.insert("lapses".into(), json!(lapses));
    card.insert("last".into(), json!(now));
    Value::Object(card)
}

fn studied_theory_lessons(input: &Value) -> Vec<Value> {
    let course = input.get("course").unwrap_or(&Value::Null);
    let course_id = course.get("id");
    let mut seen = HashSet::new();
    for event in input
        .get("events")
        .and_then(Value::as_array)
        .into_iter()
        .flatten()
    {
        if event.get("courseId") == course_id {
            if let Some(lesson_id) = event.get("lessonId").filter(|id| truthy(id)) {
                seen.insert(id_key(lesson_id));
            }
        }
    }
    let completed = input.get("completed");
    course_outline(&json!({"course":course}))["lessonIds"]
        .as_array()
        .into_iter()
        .flatten()
        .filter(|lesson_id| {
            seen.contains(&id_key(lesson_id))
                || completed
                    .and_then(|completed| completed.get(js_property_key(lesson_id)))
                    .is_some_and(truthy)
        })
        .cloned()
        .collect()
}

fn theory_card_id(lesson_id: &Value, index: usize) -> String {
    format!("{}:{index}", js_property_key(lesson_id))
}

fn theory_weakness(input: &Value, lesson_id: &Value) -> f64 {
    input
        .get("weak")
        .and_then(|weak| weak.get(js_property_key(lesson_id)))
        .filter(|value| truthy(value))
        .map(|value| number(Some(value)))
        .unwrap_or(0.0)
}

fn theory_cards_in_lesson<'a>(input: &'a Value, lesson_id: &Value) -> &'a [Value] {
    input
        .get("bank")
        .and_then(|bank| bank.get(js_property_key(lesson_id)))
        .and_then(Value::as_array)
        .map(Vec::as_slice)
        .unwrap_or_default()
}

pub fn build_theory_session(input: &Value) -> Value {
    let now = input
        .get("now")
        .map(|value| number(Some(value)))
        .unwrap_or(0.0);
    let size = requested_count(input, "size", 8.0);
    let max_new = input
        .get("maxNew")
        .map(|value| number(Some(value)))
        .unwrap_or(4.0);
    let cards = input.get("cards");
    let mut due = Vec::new();
    let mut fresh = Vec::new();

    for lesson_id in studied_theory_lessons(input) {
        for (index, exercise) in theory_cards_in_lesson(input, &lesson_id).iter().enumerate() {
            let card = theory_card(exercise);
            if card.is_null() {
                continue;
            }
            let id = theory_card_id(&lesson_id, index);
            let state = cards
                .and_then(|cards| cards.get(&id))
                .filter(|state| truthy(state))
                .cloned();
            let mut item = Map::new();
            item.insert("id".into(), json!(id));
            item.insert("lessonId".into(), lesson_id.clone());
            if let Some(card) = card.as_object() {
                item.extend(card.clone());
            }
            item.insert(
                "state".into(),
                state.clone().unwrap_or_else(fresh_theory_card),
            );

            if let Some(state) = state {
                let due_at = field_number(&state, "due");
                if due_at <= now {
                    let late = (now - due_at) / 86_400_000.0 + theory_weakness(input, &lesson_id);
                    item.insert("late".into(), json!(late));
                    due.push(Value::Object(item));
                }
            } else {
                item.insert("late".into(), json!(theory_weakness(input, &lesson_id)));
                fresh.push(Value::Object(item));
            }
        }
    }

    let sort_late = |left: &Value, right: &Value| {
        field_number(right, "late")
            .partial_cmp(&field_number(left, "late"))
            .unwrap_or(std::cmp::Ordering::Equal)
    };
    due.sort_by(sort_late);
    fresh.sort_by(sort_late);
    let mut output = due.into_iter().take(size).collect::<Vec<_>>();
    let mut new_count = output
        .iter()
        .filter(|item| {
            !truthy(
                item.get("state")
                    .and_then(|state| state.get("last"))
                    .unwrap_or(&Value::Null),
            )
        })
        .count();
    for card in fresh {
        if output.len() >= size || (new_count as f64) >= max_new {
            break;
        }
        output.push(card);
        new_count += 1;
    }
    Value::Array(output)
}

pub fn count_theory(input: &Value) -> Value {
    let now = input
        .get("now")
        .map(|value| number(Some(value)))
        .unwrap_or(0.0);
    let cards = input.get("cards");
    let mut due = 0;
    let mut fresh = 0;
    for lesson_id in studied_theory_lessons(input) {
        for (index, exercise) in theory_cards_in_lesson(input, &lesson_id).iter().enumerate() {
            if theory_card(exercise).is_null() {
                continue;
            }
            let id = theory_card_id(&lesson_id, index);
            let state = cards
                .and_then(|cards| cards.get(&id))
                .filter(|state| truthy(state));
            if let Some(state) = state {
                if field_number(state, "due") <= now {
                    due += 1;
                }
            } else {
                fresh += 1;
            }
        }
    }
    json!({"due":due,"fresh":fresh,"total":due+fresh})
}

fn adaptive_rank(exercise: &Value) -> f64 {
    if exercise.get("challengeId").is_some_and(truthy) {
        3.0
    } else if exercise.get("t").and_then(Value::as_str) == Some("mc") {
        1.0
    } else {
        2.0
    }
}



/// Adapta todas las ranuras iniciales de una lección en una transición Rust.
/// Conserva el ejercicio original si no hay reemplazo y evita repetir preguntas.
pub fn tune_lesson_exercises(input: &Value) -> Value {
    let mut session = input.get("session")
        .and_then(Value::as_array)
        .cloned()
        .unwrap_or_default();
    let pools = input.get("pools").unwrap_or(&Value::Null);
    let lesson_id = input.get("lessonId").cloned().unwrap_or(Value::Null);
    let level = input.get("level").cloned().unwrap_or_else(||json!(2));
    let seeds = input.get("randomSeeds").and_then(Value::as_array);

    for slot in 0..session.len() {
        let key = session[slot].get("_lessonId")
            .filter(|value|truthy(value))
            .cloned()
            .unwrap_or_else(||lesson_id.clone());
        let pool = pools.get(js_property_key(&key))
            .and_then(Value::as_array)
            .cloned()
            .unwrap_or_default();
        if pool.is_empty() { continue; }
        let seed = seeds.and_then(|items|items.get(slot))
            .cloned().unwrap_or_else(||json!(0));
        let selection = select_adaptive_exercise(&json!({
            "session":session,
            "slot":slot,
            "exercises":pool,
            "level":level,
            "randomSeed":seed
        }));
        let Some(index) = selection.as_u64().map(|value|value as usize) else {
            continue;
        };
        let Some(source) = pool.get(index) else { continue };
        let mut replacement = source.as_object().cloned().unwrap_or_default();
        let exercise_id = json!(format!("{}:{index}",js_string(&key)));
        replacement.insert("_lessonId".to_owned(),key);
        replacement.insert("_exerciseIndex".to_owned(),json!(index));
        replacement.insert("_exerciseId".to_owned(),exercise_id);
        session[slot] = Value::Object(replacement);
    }
    Value::Array(session)
}

#[cfg(test)]
mod tune_lesson_exercises_tests {
    use super::tune_lesson_exercises;
    use serde_json::json;

    #[test]
    fn adapts_each_slot_with_its_own_lesson_pool_and_stable_metadata() {
        let result = tune_lesson_exercises(&json!({
            "lessonId":"lesson-a",
            "level":2,
            "randomSeeds":[0.2,0.8],
            "session":[
                {"q":"old-a","t":"mc","_lessonId":"lesson-a"},
                {"q":"old-b","t":"type","_lessonId":"lesson-b"}
            ],
            "pools":{
                "lesson-a":[{"q":"old-a","t":"mc"},{"q":"new-a","t":"mc"}],
                "lesson-b":[{"q":"old-b","t":"type"},{"q":"new-b","t":"type"}]
            }
        }));
        assert_eq!(result[0]["q"],"new-a");
        assert_eq!(result[0]["_lessonId"],"lesson-a");
        assert_eq!(result[0]["_exerciseIndex"],1);
        assert_eq!(result[0]["_exerciseId"],"lesson-a:1");
        assert_eq!(result[1]["q"],"new-b");
        assert_eq!(result[1]["_lessonId"],"lesson-b");
        assert_eq!(result[1]["_exerciseIndex"],1);
        assert_eq!(result[1]["_exerciseId"],"lesson-b:1");
    }

    #[test]
    fn leaves_a_slot_unchanged_when_the_lesson_pool_has_no_safe_candidate() {
        let result = tune_lesson_exercises(&json!({
            "lessonId":"lesson-a",
            "level":2,
            "randomSeeds":[0.5],
            "session":[{"q":"current","t":"mc","_lessonId":"lesson-a","_exerciseIndex":7}],
            "pools":{"lesson-a":[{"q":"current","t":"mc"}]}
        }));
        assert_eq!(result[0]["q"],"current");
        assert_eq!(result[0]["_exerciseIndex"],7);
    }
}


pub fn select_adaptive_exercise(input: &Value) -> Value {
    let Some(session) = input.get("session").and_then(Value::as_array) else {
        return Value::Null;
    };
    let slot = requested_count(input, "slot", 0.0);
    let Some(current) = session.get(slot) else {
        return Value::Null;
    };
    let code = current.get("t").and_then(Value::as_str) == Some("code");
    let mut used = HashSet::new();
    for exercise in session {
        let question = exercise
            .get("q")
            .map(id_key)
            .unwrap_or_else(|| "undefined".into());
        used.insert(question);
    }

    let level = field_number(input, "level");
    let current_gap = (adaptive_rank(current) - level).abs();
    let mut candidates = input
        .get("exercises")
        .and_then(Value::as_array)
        .into_iter()
        .flatten()
        .enumerate()
        .filter_map(|(index, exercise)| {
            if (exercise.get("t").and_then(Value::as_str) == Some("code")) != code {
                return None;
            }
            let question = exercise
                .get("q")
                .map(id_key)
                .unwrap_or_else(|| "undefined".into());
            if used.contains(&question) {
                return None;
            }
            let gap = (adaptive_rank(exercise) - level).abs();
            Some((index, gap))
        })
        .collect::<Vec<_>>();
    let best = candidates.iter().map(|(_, gap)| *gap).reduce(f64::min);
    let Some(best) = best else {
        return Value::Null;
    };
    if best > current_gap {
        return Value::Null;
    }
    candidates.retain(|(_, gap)| *gap == best);
    let seed = field_number(input, "randomSeed");
    let selected = if seed.is_finite() {
        ((seed.clamp(0.0, 1.0) * candidates.len() as f64) as usize).min(candidates.len() - 1)
    } else {
        0
    };
    json!(candidates[selected].0)
}

pub fn arrange_exercises(input: &Value) -> Value {
    let Some(items) = input.as_array() else {
        return Value::Array(Vec::new());
    };
    let strip = |item: &Value| {
        let mut item = item.as_object().cloned().unwrap_or_default();
        item.remove("_risk");
        item.remove("_why");
        Value::Object(item)
    };
    if items.len() < 3 {
        return Value::Array(items.iter().map(strip).collect());
    }
    let risk_order = |a: &Value, b: &Value| {
        field_number(a, "_risk")
            .partial_cmp(&field_number(b, "_risk"))
            .unwrap_or(std::cmp::Ordering::Equal)
    };
    let mut sorted = items.clone();
    sorted.sort_by(risk_order);
    let warm = sorted.remove(0);
    sorted.sort_by(|a, b| risk_order(b, a));
    let mut arranged = vec![warm];
    while !sorted.is_empty() {
        let last_lesson = arranged.last().and_then(|item| item.get("_lessonId"));
        let index = sorted
            .iter()
            .position(|item| item.get("_lessonId") != last_lesson)
            .unwrap_or(0);
        arranged.push(sorted.remove(index));
    }
    Value::Array(arranged.iter().map(strip).collect())
}

struct ClientRng(u64);

impl ClientRng {
    fn new(seed: f64) -> Self {
        let seed = if seed.is_finite() {
            (seed.clamp(0.0, 1.0) * ((1u64 << 53) as f64)) as u64
        } else {
            0
        };
        Self(seed.wrapping_add(0x9e3779b97f4a7c15))
    }

    fn next(&mut self) -> f64 {
        self.0 = self
            .0
            .wrapping_mul(6_364_136_223_846_793_005)
            .wrapping_add(1);
        ((self.0 >> 11) as f64) / ((1u64 << 53) as f64)
    }
}



/// Añade IDs estables y metadatos de lección a los ejercicios y, a continuación,
/// intercala los retos. La aleatoriedad se suministra desde el host del navegador.
pub fn prepare_lesson_session(input: &Value) -> Value {
    let exercises = input.get("exercises").and_then(Value::as_array).cloned().unwrap_or_default();
    let default_lesson = input.get("lessonId").cloned().unwrap_or(Value::Null);
    let mut identified = Vec::with_capacity(exercises.len());

    for (index, exercise) in exercises.into_iter().enumerate() {
        let mut object = exercise.as_object().cloned().unwrap_or_default();
        let lesson_id = object.get("_lessonId")
            .filter(|value| truthy(value))
            .cloned()
            .unwrap_or_else(||default_lesson.clone());
        let exercise_index = object.get("_exerciseIndex")
            .filter(|value| !value.is_null())
            .cloned()
            .unwrap_or_else(||json!(index));
        let challenge_id = object.get("challengeId")
            .filter(|value| truthy(value))
            .map(js_string)
            .unwrap_or_else(||js_string(&exercise_index));
        let exercise_id = object.get("_exerciseId")
            .filter(|value| truthy(value))
            .cloned()
            .unwrap_or_else(||json!(format!("{}:{}",js_string(&lesson_id),challenge_id)));

        object.insert("_lessonId".to_owned(),lesson_id);
        object.insert("_exerciseIndex".to_owned(),exercise_index);
        object.insert("_exerciseId".to_owned(),exercise_id);
        identified.push(Value::Object(object));
    }

    interleave_challenges(&json!({
        "items":identified,
        "randomSeed":input.get("randomSeed").cloned().unwrap_or_else(||json!(0))
    }))
}

#[cfg(test)]
mod lesson_session_preparation_tests {
    use super::prepare_lesson_session;
    use serde_json::json;

    #[test]
    fn assigns_default_ids_and_preserves_explicit_metadata() {
        let result = prepare_lesson_session(&json!({
            "lessonId":"lesson-a",
            "randomSeed":0.4,
            "exercises":[
                {"q":"first","t":"mc"},
                {"q":"second","t":"type","challengeId":"challenge-2",
                    "_lessonId":"lesson-b","_exerciseIndex":9,"_exerciseId":"custom-id"}
            ]
        }));
        let regular = result.as_array().unwrap().iter()
            .find(|item| item["q"] == "first").unwrap();
        let explicit = result.as_array().unwrap().iter()
            .find(|item| item["q"] == "second").unwrap();
        assert_eq!(regular["_lessonId"],"lesson-a");
        assert_eq!(regular["_exerciseIndex"],0);
        assert_eq!(regular["_exerciseId"],"lesson-a:0");
        assert_eq!(explicit["_lessonId"],"lesson-b");
        assert_eq!(explicit["_exerciseIndex"],9);
        assert_eq!(explicit["_exerciseId"],"custom-id");
    }

    #[test]
    fn creates_challenge_ids_from_challenge_id_and_interleaves_without_reordering_regular_items() {
        let result = prepare_lesson_session(&json!({
            "lessonId":"lesson-x",
            "randomSeed":0.6,
            "exercises":[
                {"q":"regular-a","t":"mc"},
                {"q":"special","t":"challenge","challengeKind":"bonus","challengeId":"extra"},
                {"q":"regular-b","t":"type"},
                {"q":"regular-c","t":"mc"}
            ]
        }));
        let items = result.as_array().unwrap();
        let regular = items.iter().filter(|item| item.get("challengeKind").is_none()).collect::<Vec<_>>();
        assert_eq!(regular.iter().map(|item|item["q"].as_str().unwrap()).collect::<Vec<_>>(),
            vec!["regular-a","regular-b","regular-c"]);
        let special = items.iter().find(|item|item["q"]=="special").unwrap();
        assert_eq!(special["_lessonId"],"lesson-x");
        assert_eq!(special["_exerciseIndex"],1);
        assert_eq!(special["_exerciseId"],"lesson-x:extra");
        assert_eq!(items.len(),4);
    }
}


pub fn interleave_challenges(input: &Value) -> Value {
    let items = input
        .get("items")
        .and_then(Value::as_array)
        .cloned()
        .unwrap_or_default();
    let regular = items
        .iter()
        .filter(|item| !item.get("challengeKind").is_some_and(truthy))
        .cloned()
        .collect::<Vec<_>>();
    let special = items
        .iter()
        .filter(|item| item.get("challengeKind").is_some_and(truthy))
        .cloned()
        .collect::<Vec<_>>();
    if special.is_empty() || regular.len() < 2 {
        return Value::Array(items);
    }

    let mut rng = ClientRng::new(field_number(input, "randomSeed"));
    let chosen = if special.len() > 1 && rng.next() >= 0.8 {
        special
    } else {
        let index = (rng.next() * special.len() as f64) as usize;
        vec![special[index.min(special.len() - 1)].clone()]
    };
    let mut gaps = (1..regular.len()).collect::<Vec<_>>();
    for index in (1..gaps.len()).rev() {
        let swap = (rng.next() * (index + 1) as f64) as usize;
        gaps.swap(index, swap.min(index));
    }
    let selected_gaps = chosen.len().min(gaps.len());
    gaps.truncate(selected_gaps);
    gaps.sort_unstable();

    let mut result = Vec::with_capacity(regular.len() + gaps.len());
    let mut challenge_index = 0;
    for (index, item) in regular.into_iter().enumerate() {
        result.push(item);
        if gaps.binary_search(&(index + 1)).is_ok() && challenge_index < chosen.len() {
            result.push(chosen[challenge_index].clone());
            challenge_index += 1;
        }
    }
    result.extend(chosen.into_iter().skip(challenge_index));
    Value::Array(result)
}

struct DailyChallengeRng(u32);

impl DailyChallengeRng {
    fn new(seed: &str) -> Self {
        let seed = seed.chars().fold(7u32, |hash, character| {
            let mut units = [0; 2];
            hash.wrapping_mul(31)
                .wrapping_add(character.encode_utf16(&mut units)[0] as u32)
        });
        Self(seed)
    }

    fn next(&mut self) -> f64 {
        self.0 = self.0.wrapping_add(0x6D2B79F5);
        let mut value = self.0;
        value = (value ^ (value >> 15)).wrapping_mul(value | 1);
        value ^= value.wrapping_add((value ^ (value >> 7)).wrapping_mul(value | 61));
        (value ^ (value >> 14)) as f64 / 4_294_967_296.0
    }
}

pub fn daily_challenge_ids(input: &Value) -> Value {
    let seed = input
        .get("seed")
        .and_then(Value::as_str)
        .unwrap_or_default();
    let slots = input
        .get("slots")
        .and_then(Value::as_array)
        .cloned()
        .unwrap_or_default();
    let mut rng = DailyChallengeRng::new(seed);
    let mut used = HashSet::new();
    Value::Array(
        slots
            .iter()
            .map(|slot| {
                let candidates = slot
                    .as_array()
                    .into_iter()
                    .flatten()
                    .filter_map(Value::as_str)
                    .filter(|id| !used.contains(*id))
                    .collect::<Vec<_>>();
                let selected = candidates.get((rng.next() * candidates.len() as f64) as usize);
                if let Some(id) = selected {
                    used.insert((*id).to_owned());
                    json!(id)
                } else {
                    Value::Null
                }
            })
            .collect(),
    )
}

fn daily_challenge_slots() -> Value {
    json!([
        ["xp", "time", "les", "ok", "ft", "ai", "prac", "order", "slide", "typed"],
        [
            "xp", "time", "combo", "les", "perf", "ok", "ft", "ai", "prac", "fast", "chain",
            "order", "slide", "typed"
        ],
        [
            "xp", "time", "combo", "les", "perf", "ok", "ft", "ai", "fast", "chain", "order",
            "slide", "typed"
        ]
    ])
}

fn daily_challenge_target(id: &str, slot: usize) -> Option<f64> {
    Some(match (id, slot) {
        ("xp", 0) => 20.0,
        ("xp", 1) => 40.0,
        ("xp", 2) => 80.0,
        ("time", 0) => 3.0,
        ("time", 1) => 5.0,
        ("time", 2) => 10.0,
        ("combo", 1) => 10.0,
        ("combo", 2) => 15.0,
        ("les", 0) => 1.0,
        ("les", 1) => 2.0,
        ("les", 2) => 3.0,
        ("perf", 1) => 1.0,
        ("perf", 2) => 2.0,
        ("ok", 0) => 8.0,
        ("ok", 1) => 15.0,
        ("ok", 2) => 25.0,
        ("ft", 0) => 5.0,
        ("ft", 1) => 8.0,
        ("ft", 2) => 12.0,
        ("ai", 0) => 1.0,
        ("ai", 1) => 2.0,
        ("ai", 2) => 3.0,
        ("prac", 0) => 1.0,
        ("prac", 1) => 2.0,
        ("fast", 1) => 3.0,
        ("fast", 2) => 5.0,
        ("chain", 1) => 3.0,
        ("chain", 2) => 5.0,
        ("order", 0) => 1.0,
        ("order", 1) => 2.0,
        ("order", 2) => 3.0,
        ("slide", 0) => 1.0,
        ("slide", 1) => 2.0,
        ("slide", 2) => 3.0,
        ("typed", 0) => 1.0,
        ("typed", 1) => 2.0,
        ("typed", 2) => 3.0,
        _ => return None,
    })
}

fn daily_challenge_icon(id: &str) -> &'static str {
    match id {
        "xp" => "⚡",
        "time" => "⏱️",
        "combo" => "🔥",
        "les" => "📚",
        "perf" => "🎯",
        "ok" => "✅",
        "ft" => "💡",
        "ai" => "🤖",
        "prac" => "🏋️",
        "fast" => "🐆",
        "chain" => "⛓️",
        "order" => "🧩",
        "slide" => "📈",
        "typed" => "⌨️",
        _ => "",
    }
}

fn daily_challenge_text(id: &str, target: i64) -> String {
    let plural = |singular: &'static str, plural: &'static str| {
        if target == 1 {
            singular
        } else {
            plural
        }
    };
    match id {
        "xp" => format!("Gana {target} EXP"),
        "time" => format!("Aprende durante {target} minutos"),
        "combo" => format!("Obtén {target} EXP en bonos por combo"),
        "les" => format!("Completa {target} {}", plural("lección", "lecciones")),
        "perf" => format!(
            "Completa {target} {}",
            plural("lección sin errores", "lecciones sin errores")
        ),
        "ok" => format!("Responde bien {target} ejercicios"),
        "ft" => format!("Acierta {target} ejercicios a la primera"),
        "ai" if target == 1 => "Pregunta algo al tutor IA".to_owned(),
        "ai" => format!("Pregunta {target} veces al tutor IA"),
        "prac" => format!("Completa {target} {}", plural("práctica", "prácticas")),
        "fast" => format!("Acierta {target} ejercicios a la primera en menos de 6 s"),
        "chain" => format!("Encadena {target} aciertos seguidos a la primera"),
        "order" => format!("Ordena los pasos bien {target} {}", plural("vez", "veces")),
        "slide" => format!(
            "Acierta {target} {} con la gráfica",
            plural("ejercicio", "ejercicios")
        ),
        "typed" => format!("Escribe bien {target} {}", plural("derivada", "derivadas")),
        _ => String::new(),
    }
}

fn daily_challenge_progress(state: &Value, id: &str) -> f64 {
    let counters = state.get("dc").unwrap_or(&Value::Null);
    let counter = |key| {
        counters
            .get(key)
            .filter(|value| truthy(value))
            .map(|value| number(Some(value)))
            .unwrap_or(0.0)
    };
    match id {
        "xp" => number(state.get("xt")),
        "time" => counter("sec") / 60.0,
        "combo" => counter("bonus"),
        "les" => counter("les"),
        "perf" => counter("perf"),
        "ok" => counter("ok"),
        "ft" => counter("ft"),
        "ai" => counter("ai"),
        "prac" => counter("prac"),
        "fast" => counter("fast"),
        "chain" => counter("mxc"),
        "order" => counter("t_order"),
        "slide" => counter("t_slide"),
        "typed" => counter("t_type"),
        _ => f64::NAN,
    }
}

pub fn daily_quests(input: &Value) -> Value {
    let selected = daily_challenge_ids(&json!({
        "seed":input.get("seed").cloned().unwrap_or(Value::Null),
        "slots":daily_challenge_slots()
    }));
    let selected = selected.as_array().cloned().unwrap_or_default();
    let state = input.get("state").unwrap_or(&Value::Null);
    let done = state
        .get("dq")
        .and_then(|dq| dq.get("done"))
        .unwrap_or(&Value::Null);
    let got = state
        .get("dq")
        .and_then(|dq| dq.get("got"))
        .unwrap_or(&Value::Null);
    let quests = selected
        .iter()
        .enumerate()
        .filter_map(|(slot, selected_id)| {
            let id = selected_id.as_str()?;
            let target = daily_challenge_target(id, slot)?;
            let progress = daily_challenge_progress(state, id);
            let target_integer = target as i64;
            let gem_reward = [10, 20, 40][slot];
            Some(json!({
                "slot":slot,
                "id":id,
                "icon":daily_challenge_icon(id),
                "text":daily_challenge_text(id,target_integer),
                "n":target,
                "v":json_number_or_null(js_min(progress,target)),
                "shown":json_number_or_null(js_min(progress.floor(),target)),
                "done":done.get(slot.to_string()).is_some_and(truthy)||progress>=target,
                "got":got.get(slot.to_string()).is_some_and(truthy),
                "gems":gem_reward
            }))
        })
        .collect::<Vec<_>>();
    json!({"quests":quests,"monthGems":60})
}

fn state_object(state: &Value, key: &str) -> Map<String, Value> {
    state
        .get(key)
        .and_then(Value::as_object)
        .cloned()
        .unwrap_or_default()
}

fn js_add(left: &Value, right: &Value) -> Value {
    if matches!(left, Value::String(_) | Value::Array(_) | Value::Object(_))
        || matches!(right, Value::String(_) | Value::Array(_) | Value::Object(_))
    {
        return json!(format!("{}{}", js_string(left), js_string(right)));
    }
    let sum = number(Some(left)) + number(Some(right));
    if sum.is_finite() {
        json!(sum)
    } else {
        Value::Null
    }
}

fn plus_one_or_zero(value: Option<&Value>) -> Value {
    let base = value
        .filter(|value| truthy(value))
        .cloned()
        .unwrap_or_else(|| json!(0));
    js_add(&base, &json!(1))
}

fn increment_number(value: Option<&Value>) -> Value {
    let incremented = number(value) + 1.0;
    if incremented.is_finite() {
        json!(incremented)
    } else {
        Value::Null
    }
}

fn increment_progress_counter(
    state: &mut Map<String, Value>,
    container: &str,
    key: &str,
    amount: &Value,
) {
    let counters = state
        .entry(container.to_owned())
        .or_insert_with(|| json!({}))
        .as_object_mut()
        .expect("progress counters must be an object");
    let previous = counters
        .get(key)
        .filter(|value| truthy(value))
        .cloned()
        .unwrap_or_else(|| json!(0));
    counters.insert(key.to_owned(), js_add(&previous, amount));
}

fn raise_progress_peak(state: &mut Map<String, Value>, container: &str, key: &str, value: f64) {
    let counters = state
        .entry(container.to_owned())
        .or_insert_with(|| json!({}))
        .as_object_mut()
        .expect("progress counters must be an object");
    let current = counters
        .get(key)
        .filter(|current| truthy(current))
        .map(|current| number(Some(current)))
        .unwrap_or(0.0);
    counters.insert(key.to_owned(), json_number_or_null(js_max(current, value)));
}

pub fn track_progress(input: &Value) -> Value {
    let mut state = input
        .get("state")
        .and_then(Value::as_object)
        .cloned()
        .unwrap_or_default();
    let action = input.get("action").and_then(Value::as_str).unwrap_or("");
    let mut result = Value::Null;
    let mut changed = true;
    let increment_both = |state: &mut Map<String, Value>, key: &str, amount: &Value| {
        increment_progress_counter(state, "c", key, amount);
        increment_progress_counter(state, "dc", key, amount);
    };

    match action {
        "time" => {
            let seconds = js_min(number(input.get("ms")), 90_000.0) / 1_000.0;
            increment_both(&mut state, "sec", &json_number_or_null(seconds));
        }
        "right" => {
            increment_both(&mut state, "ok", &json!(1));
            let exercise_type = input
                .get("type")
                .map(js_property_key)
                .unwrap_or_else(|| "undefined".to_owned());
            increment_both(&mut state, &format!("t_{exercise_type}"), &json!(1));

            let tries = input.get("tries").cloned().unwrap_or(Value::Null);
            let ms = number(input.get("ms"));
            let mut combo = state
                .get("cmb")
                .filter(|value| truthy(value))
                .cloned()
                .unwrap_or_else(|| json!(0));
            let bonus;
            if !truthy(&tries) {
                increment_both(&mut state, "ft", &json!(1));
                combo = js_add(&combo, &json!(1));
                state.insert("cmb".to_owned(), combo.clone());
                let combo_number = number(Some(&combo));
                bonus = if combo_number >= 3.0 {
                    js_min(5.0, combo_number)
                } else {
                    0.0
                };
                raise_progress_peak(&mut state, "c", "mxc", combo_number);
                raise_progress_peak(&mut state, "dc", "mxc", combo_number);
                if ms < 6_000.0 {
                    increment_both(&mut state, "fast", &json!(1));
                }
                if ms < 1_500.0 {
                    increment_progress_counter(&mut state, "c", "blink", &json!(1));
                }
            } else {
                increment_progress_counter(&mut state, "c", "retry", &json!(1));
                if number(Some(&tries)) >= 3.0 {
                    increment_progress_counter(&mut state, "c", "stub", &json!(1));
                }
                bonus = 0.0;
            }
            result = json!({"bonus":bonus,"combo":combo});
        }
        "wrong" => {
            increment_progress_counter(&mut state, "c", "bad", &json!(1));
            state.insert("cmb".to_owned(), json!(0));
            if !input.get("hp").is_some_and(truthy) {
                increment_progress_counter(&mut state, "c", "zero", &json!(1));
            }
        }
        "quit" => increment_progress_counter(&mut state, "c", "quit", &json!(1)),
        "ask" => {
            increment_both(&mut state, "ai", &json!(1));
            let previous = state
                .get("la")
                .filter(|value| truthy(value))
                .cloned()
                .unwrap_or_else(|| json!(0));
            state.insert("la".to_owned(), js_add(&previous, &json!(1)));
        }
        "view" => {
            let view = input.get("view").map(js_property_key).unwrap_or_default();
            let seen = state
                .entry("seen".to_owned())
                .or_insert_with(|| json!({}))
                .as_object_mut()
                .expect("seen views must be an object");
            if !seen.get(&view).is_some_and(truthy) {
                seen.insert(view, json!(1));
            } else {
                changed = false;
            }
        }
        "mute" => increment_progress_counter(&mut state, "c", "mute", &json!(1)),
        "poke" => {
            let key = input.get("key").map(js_property_key).unwrap_or_default();
            increment_progress_counter(&mut state, "c", &key, &json!(1));
        }
        "lesson_counters" => {
            let practice = input.get("practice").is_some_and(truthy);
            increment_both(&mut state, "les", &json!(1));
            if practice {
                increment_both(&mut state, "prac", &json!(1));
                if input.get("hpBefore").is_some_and(|value| number(Some(value)) < 5.0) {
                    increment_progress_counter(&mut state, "c", "refill", &json!(1));
                }
                if !input.get("hpBefore").is_some_and(truthy) {
                    increment_progress_counter(&mut state, "c", "revive", &json!(1));
                }
            } else {
                increment_progress_counter(&mut state, "c", "path", &json!(1));
            }

            if input.get("perfect").is_some_and(truthy) {
                increment_both(&mut state, "perf", &json!(1));
                let previous = state
                    .get("c")
                    .and_then(|counters| counters.get("ps"))
                    .filter(|value| truthy(value))
                    .cloned()
                    .unwrap_or_else(|| json!(0));
                let streak = js_add(&previous, &json!(1));
                state.entry("c".to_owned())
                    .or_insert_with(|| json!({}))
                    .as_object_mut()
                    .expect("progress counters must be an object")
                    .insert("ps".to_owned(), streak.clone());
                raise_progress_peak(&mut state, "c", "bps", number(Some(&streak)));

                if input.get("ms").is_some_and(|value| number(Some(value)) < 30_000.0) {
                    increment_progress_counter(&mut state, "c", "sprint", &json!(1));
                }
            } else {
                state.entry("c".to_owned())
                    .or_insert_with(|| json!({}))
                    .as_object_mut()
                    .expect("progress counters must be an object")
                    .insert("ps".to_owned(), json!(0));
            }

            if input.get("flash").is_some_and(truthy) {
                increment_progress_counter(&mut state, "c", "flash", &json!(1));
            }
            if !practice && input.get("hp").and_then(Value::as_f64).is_some_and(|hp| hp == 1.0) {
                increment_progress_counter(&mut state, "c", "thread", &json!(1));
            }
            if input.get("muted").is_some_and(truthy) {
                increment_progress_counter(&mut state, "c", "muted", &json!(1));
            }
            if let Some(bonus) = input.get("bonus").filter(|value| truthy(value)) {
                increment_both(&mut state, "bonus", bonus);
            }

            let hour = input.get("hour").map(|value| number(Some(value))).unwrap_or(f64::NAN);
            if (4.0..7.0).contains(&hour) {
                increment_progress_counter(&mut state, "c", "dawn", &json!(1));
            }
            if hour >= 23.0 || hour < 4.0 {
                increment_progress_counter(&mut state, "c", "night", &json!(1));
            }
        }
        "lesson_calendar" => {
            if input.get("newDay").is_some_and(truthy) {
                let gap = number(input.get("gapDays"));
                if gap >= 7.0 {
                    increment_progress_counter(&mut state, "c", "back7", &json!(1));
                }
                if gap >= 30.0 {
                    increment_progress_counter(&mut state, "c", "back30", &json!(1));
                }

                let previous = state.get("s").cloned().unwrap_or_else(|| json!(0));
                let streak = js_add(&previous, &json!(1));
                state.insert("s".to_owned(), streak.clone());
                let best = number(state.get("bs"));
                state.insert("bs".to_owned(), json_number_or_null(js_max(best, number(Some(&streak)))));
                if let Some(today) = input.get("today") {
                    state.insert("last".to_owned(), today.clone());
                }
                increment_progress_counter(&mut state, "c", "days", &json!(1));
                if input.get("weekend").is_some_and(truthy) {
                    increment_progress_counter(&mut state, "c", "wknd", &json!(1));
                }
            }

            let week_id = input.get("weekId").cloned().unwrap_or(Value::Null);
            if state.get("cw") != Some(&week_id) {
                state.insert("cw".to_owned(), week_id);
                increment_progress_counter(&mut state, "c", "wkc", &json!(1));
            }

            let month_key = input.get("monthKey").cloned().unwrap_or(Value::Null);
            if state.get("cm") != Some(&month_key) {
                state.insert("cm".to_owned(), month_key);
                increment_progress_counter(&mut state, "c", "mo", &json!(1));
            }

            raise_progress_peak(&mut state, "c", "bd", number(input.get("xt")));
            raise_progress_peak(&mut state, "c", "bw", number(input.get("wk")));
            let daily_lessons = input.get("dailyLessons").map(|value| number(Some(value))).unwrap_or(0.0);
            raise_progress_peak(&mut state, "c", "bl", daily_lessons);
        }
        "lesson_activity" => {
            let mut activity = state
                .get("act")
                .and_then(Value::as_object)
                .cloned()
                .unwrap_or_default();
            let today = input.get("today").and_then(Value::as_str).unwrap_or("");
            if !today.is_empty() {
                activity.insert(today.to_owned(), json!(1));
            }
            let mut ordered_keys = input
                .get("activityKeys")
                .and_then(Value::as_array)
                .cloned()
                .unwrap_or_else(|| activity.keys().map(|key| json!(key)).collect());
            if !today.is_empty()
                && !ordered_keys.iter().any(|key| key.as_str() == Some(today))
            {
                ordered_keys.push(json!(today));
            }
            if ordered_keys.len() > 60 {
                if let Some(oldest) = ordered_keys.first().and_then(Value::as_str) {
                    activity.remove(oldest);
                }
            }
            state.insert("act".to_owned(), Value::Object(activity));

            let week_id = input.get("weekId").and_then(Value::as_str).unwrap_or("");
            let rank = number(input.get("rank"));
            let mut weekly_ranks = state
                .get("wr")
                .and_then(Value::as_object)
                .cloned()
                .unwrap_or_default();
            let previous = weekly_ranks
                .get(week_id)
                .filter(|value| !value.is_null())
                .map(|value| number(Some(value)))
                .unwrap_or(99.0);
            weekly_ranks.insert(week_id.to_owned(), json_number_or_null(js_min(previous, rank)));
            state.insert("wr".to_owned(), Value::Object(weekly_ranks));
        }
        "claimed" | "sync" => {}
        _ => return json!({"error":"unknown_action"}),
    }

    json!({"state":state,"result":result,"changed":changed})
}

pub fn gain_xp(input: &Value) -> Value {
    let state = input.get("state").unwrap_or(&Value::Null);
    let amount = input.get("amount").cloned().unwrap_or(Value::Null);
    let mut history = state_object(state, "xh");
    let day = input.get("day").and_then(Value::as_str).unwrap_or("");
    let previous = history
        .get(day)
        .filter(|value| truthy(value))
        .cloned()
        .unwrap_or_else(|| json!(0));
    history.insert(day.to_owned(), js_add(&previous, &amount));
    json!({
        "xp":js_add(&state.get("xp").cloned().unwrap_or(Value::Null),&amount),
        "wk":js_add(&state.get("wk").cloned().unwrap_or(Value::Null),&amount),
        "xt":js_add(&state.get("xt").cloned().unwrap_or(Value::Null),&amount),
        "xh":Value::Object(history)
    })
}

pub fn gain_gems(input: &Value) -> Value {
    let state = input.get("state").unwrap_or(&Value::Null);
    let amount = input.get("amount").cloned().unwrap_or(Value::Null);
    let counters = state_object(state, "c");
    let previous = counters
        .get("gem")
        .filter(|value| truthy(value))
        .cloned()
        .unwrap_or_else(|| json!(0));
    json!({
        "g":js_add(&state.get("g").cloned().unwrap_or(Value::Null),&amount),
        "gem":js_add(&previous,&amount)
    })
}

pub fn ensure_battle_pass(input: &Value) -> Value {
    let month = input.get("month").cloned().unwrap_or(Value::Null);
    let current = input.get("pass").filter(|value| truthy(value));
    if current.is_some_and(|pass| pass.get("m") == Some(&month)) {
        return json!({"pass":current.cloned().unwrap_or(Value::Null),"reset":false});
    }
    json!({
        "pass":{
            "m":month,
            "base":input.get("xp").cloned().unwrap_or(Value::Null),
            "prem":0,
            "got":{}
        },
        "reset":true
    })
}

pub fn sync_daily_quests(input: &Value) -> Value {
    let state = input.get("state").unwrap_or(&Value::Null);
    let quests = input
        .get("quests")
        .and_then(Value::as_array)
        .cloned()
        .unwrap_or_default();
    let mut dq = state_object(state, "dq");
    let mut done = dq
        .get("done")
        .and_then(Value::as_object)
        .cloned()
        .unwrap_or_default();
    let got = dq
        .get("got")
        .and_then(Value::as_object)
        .cloned()
        .unwrap_or_default();
    let mut counters = state_object(state, "c");
    let mut monthly = state
        .get("mc")
        .filter(|value| truthy(value))
        .and_then(Value::as_object)
        .cloned();
    let mut gems = state.get("g").cloned().unwrap_or(Value::Null);
    let mut news = 0usize;
    let mut changed = false;

    for quest in &quests {
        let Some(slot) = quest.get("slot").and_then(Value::as_u64) else {
            continue;
        };
        let key = slot.to_string();
        if quest.get("done").is_some_and(truthy) && !done.get(&key).is_some_and(truthy) {
            done.insert(key, json!(1));
            let updated = plus_one_or_zero(counters.get("dq"));
            counters.insert("dq".into(), updated);
            if let Some(monthly) = monthly.as_mut() {
                monthly.insert("n".into(), increment_number(monthly.get("n")));
            }
            news += 1;
            changed = true;
        }
    }

    let all_done = quests.iter().all(|quest| {
        quest.get("done").is_some_and(truthy)
            || quest
                .get("slot")
                .and_then(Value::as_u64)
                .is_some_and(|slot| done.get(&slot.to_string()).is_some_and(truthy))
    });
    if all_done && !dq.get("all").is_some_and(truthy) {
        dq.insert("all".into(), json!(1));
        counters.insert("dqd".into(), plus_one_or_zero(counters.get("dqd")));
        changed = true;
    }
    dq.insert("done".into(), Value::Object(done));
    dq.insert("got".into(), Value::Object(got));

    let mut medal = false;
    if let Some(monthly) = monthly.as_mut() {
        if !monthly.get("done").is_some_and(truthy)
            && number(monthly.get("n")) >= number(monthly.get("goal"))
        {
            monthly.insert("done".into(), json!(1));
            counters.insert("mon".into(), plus_one_or_zero(counters.get("mon")));
            let reward = input.get("monthGems").cloned().unwrap_or_else(|| json!(60));
            gems = js_add(&gems, &reward);
            let current = counters
                .get("gem")
                .filter(|value| truthy(value))
                .cloned()
                .unwrap_or_else(|| json!(0));
            counters.insert("gem".into(), js_add(&current, &reward));
            medal = true;
            changed = true;
        }
    }

    json!({
        "dq":Value::Object(dq),
        "c":Value::Object(counters),
        "mc":monthly.map(Value::Object).unwrap_or(Value::Null),
        "g":gems,
        "news":news,
        "medal":medal,
        "changed":changed
    })
}

pub fn claim_daily_quest(input: &Value) -> Value {
    let state = input.get("state").unwrap_or(&Value::Null);
    let Some(slot) = input.get("slot").and_then(Value::as_u64) else {
        return json!({"claimed":false,"gems":0});
    };
    let quests = input
        .get("quests")
        .and_then(Value::as_array)
        .cloned()
        .unwrap_or_default();
    let Some(quest) = quests
        .iter()
        .find(|quest| quest.get("slot").and_then(Value::as_u64) == Some(slot))
    else {
        return json!({"claimed":false,"gems":0});
    };
    if !quest.get("done").is_some_and(truthy) {
        return json!({"claimed":false,"gems":0});
    }

    let mut dq = state_object(state, "dq");
    let mut got = dq
        .get("got")
        .and_then(Value::as_object)
        .cloned()
        .unwrap_or_default();
    let key = slot.to_string();
    if got.get(&key).is_some_and(truthy) {
        return json!({"claimed":false,"gems":0});
    }
    let reward = quest.get("gems").cloned().unwrap_or_else(|| json!(0));
    got.insert(key, json!(1));
    dq.insert("got".into(), Value::Object(got));
    let mut counters = state_object(state, "c");
    counters.insert("chest".into(), plus_one_or_zero(counters.get("chest")));
    let current = counters
        .get("gem")
        .filter(|value| truthy(value))
        .cloned()
        .unwrap_or_else(|| json!(0));
    counters.insert("gem".into(), js_add(&current, &reward));
    let gems = js_add(&state.get("g").cloned().unwrap_or(Value::Null), &reward);
    json!({"claimed":true,"gems":reward,"dq":Value::Object(dq),"c":Value::Object(counters),"g":gems})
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

fn merge_league_settlement(input: &Value) -> Value {
    let mut state = input
        .get("state")
        .and_then(Value::as_object)
        .cloned()
        .unwrap_or_default();
    let response = input.get("response").unwrap_or(&Value::Null);
    let cycle = response.get("cycle").unwrap_or(&Value::Null);
    let cycle_id = cycle.get("id").cloned().unwrap_or(Value::Null);
    let same_cycle = state.get("cy") == Some(&cycle_id);

    if let Some(level) = response.get("level") {
        state.insert("lg".to_owned(), level.clone());
    }
    state.insert("cy".to_owned(), cycle_id);
    if same_cycle {
        let previous = state.get("wk").filter(|value| truthy(value));
        let previous_xp = previous.map(|value| number(Some(value))).unwrap_or(0.0);
        let current_xp = number(response.get("cycleXp"));
        state.insert("wk".to_owned(), json_number_or_null(js_max(previous_xp, current_xp)));
    } else if let Some(cycle_xp) = response.get("cycleXp") {
        state.insert("wk".to_owned(), cycle_xp.clone());
    }

    let result = response.get("result").filter(|value| truthy(value));
    let fresh = result.is_some_and(|result| {
        !state.get("lres").is_some_and(truthy)
            || state.get("lres").and_then(|old| old.get("cycle")) != result.get("cycle")
    });
    if fresh {
        if let Some(result) = result {
            state.insert("lres".to_owned(), result.clone());
        }
    }

    json!({"state":Value::Object(state),"fresh":fresh})
}

#[cfg(test)]
mod league_settlement_tests {
    use super::merge_league_settlement;
    use serde_json::json;

    #[test]
    fn keeps_best_xp_inside_a_cycle_and_resets_it_on_a_new_cycle() {
        let same = merge_league_settlement(&json!({
            "state":{"lg":1,"cy":5,"wk":120,"lres":{"cycle":4}},
            "response":{"level":2,"cycle":{"id":5},"cycleXp":150,"result":{"cycle":5}}
        }));
        assert_eq!(same["state"]["lg"],2);
        assert_eq!(same["state"]["cy"],5);
        assert_eq!(same["state"]["wk"],150.0);
        assert_eq!(same["fresh"],true);
        assert_eq!(same["state"]["lres"]["cycle"],5);

        let lower = merge_league_settlement(&json!({
            "state":same["state"],
            "response":{"level":2,"cycle":{"id":5},"cycleXp":90,"result":{"cycle":5}}
        }));
        assert_eq!(lower["state"]["wk"],150.0);
        assert_eq!(lower["fresh"],false);

        let next = merge_league_settlement(&json!({
            "state":lower["state"],
            "response":{"level":3,"cycle":{"id":6},"cycleXp":25,"result":null}
        }));
        assert_eq!(next["state"]["lg"],3);
        assert_eq!(next["state"]["cy"],6);
        assert_eq!(next["state"]["wk"],25);
        assert_eq!(next["fresh"],false);
    }
}

fn normalize_api_response(input: &Value) -> Value {
    let status = input.get("status").and_then(Value::as_u64).unwrap_or(0);
    let ok = input.get("ok").and_then(Value::as_bool).unwrap_or(status < 400);
    let body = input.get("body").cloned().unwrap_or(Value::Null);
    if ok {
        return json!({"ok":true,"data":body,"unauthorized":false});
    }

    let extra = body.get("error")
        .filter(|value| value.is_object())
        .cloned()
        .unwrap_or_else(|| json!({}));
    let code = extra.get("code").and_then(Value::as_str)
        .filter(|value| !value.is_empty())
        .unwrap_or("error");
    let fallback_message = format!("Error {status}");
    let message = extra.get("message").and_then(Value::as_str)
        .filter(|value| !value.is_empty())
        .unwrap_or(&fallback_message);
    json!({
        "ok":false,
        "unauthorized":status==401 && !input.get("quiet401").and_then(Value::as_bool).unwrap_or(false),
        "error":{
            "status":status,
            "code":code,
            "message":message,
            "extra":extra
        }
    })
}

#[cfg(test)]
mod api_response_tests {
    use super::normalize_api_response;
    use serde_json::json;

    #[test]
    fn keeps_success_payloads_unchanged() {
        assert_eq!(
            normalize_api_response(&json!({"status":200,"ok":true,"body":{"user":{"id":"u1"}}})),
            json!({"ok":true,"data":{"user":{"id":"u1"}},"unauthorized":false})
        );
    }

    #[test]
    fn normalizes_api_error_envelopes_and_defaults() {
        assert_eq!(
            normalize_api_response(&json!({
                "status":403,
                "ok":false,
                "body":{"error":{"code":"forbidden","message":"No permitido."}}
            })),
            json!({
                "ok":false,"unauthorized":false,
                "error":{
                    "status":403,
                    "code":"forbidden",
                    "message":"No permitido.",
                    "extra":{"code":"forbidden","message":"No permitido."}
                }
            })
        );
        assert_eq!(
            normalize_api_response(&json!({"status":502,"ok":false,"body":null})),
            json!({
                "ok":false,"unauthorized":false,
                "error":{"status":502,"code":"error","message":"Error 502","extra":{}}
            })
        );
    }

    #[test]
    fn only_non_quiet_unauthorized_responses_emit_the_session_signal() {
        assert_eq!(
            normalize_api_response(&json!({"status":401,"ok":false,"quiet401":true})),
            json!({
                "ok":false,"unauthorized":false,
                "error":{"status":401,"code":"error","message":"Error 401","extra":{}}
            })
        );
        assert_eq!(
            normalize_api_response(&json!({"status":401,"ok":false})),
            json!({
                "ok":false,"unauthorized":true,
                "error":{"status":401,"code":"error","message":"Error 401","extra":{}}
            })
        );
    }
}

fn syncable_account_state(input: &Value) -> Value {
    let mut state = input
        .get("state")
        .and_then(Value::as_object)
        .cloned()
        .unwrap_or_default();
    for key in ["me", "since", "lg", "cy", "lres", "fr", "bl", "rp", "cl", "myclan"] {
        state.remove(key);
    }
    if let Some(events) = state
        .get_mut("learning")
        .and_then(Value::as_object_mut)
        .and_then(|learning| learning.get_mut("events"))
        .and_then(Value::as_array_mut)
    {
        if events.len() > 300 {
            events.drain(..events.len() - 300);
        }
    }
    Value::Object(state)
}

fn should_adopt_server_state(input: &Value) -> Value {
    let server = input.get("server").unwrap_or(&Value::Null);
    let local = input.get("local").unwrap_or(&Value::Null);
    let server_data = server.get("data").unwrap_or(&Value::Null);
    let server_version = number(server.get("version"));
    let local_version = number(input.get("localVersion"));
    let should_adopt = truthy(server_data)
        && (!truthy(local)
            || (server_version > local_version
                && number(server_data.get("xp")) >= number(local.get("xp"))));
    json!(should_adopt)
}

fn sanitize_guest_xp_history(input: &Value) -> Value {
    let mut history = Map::new();
    if let Some(entries) = input.get("history").and_then(Value::as_object) {
        for (day, amount) in entries {
            let valid_day = day.len() == 10
                && day.as_bytes()[0..4].iter().all(u8::is_ascii_digit)
                && day.as_bytes()[4] == b'-'
                && day.as_bytes()[5..7].iter().all(u8::is_ascii_digit)
                && day.as_bytes()[7] == b'-'
                && day.as_bytes()[8..10].iter().all(u8::is_ascii_digit);
            let value = number(Some(amount));
            if valid_day && value.is_finite() && value > 0.0 {
                history.insert(day.clone(), json!(value.floor().min(4000.0)));
            }
        }
    }
    Value::Object(history)
}

fn merge_conflict_state(input: &Value) -> Value {
    let mut merged = input
        .get("local")
        .and_then(Value::as_object)
        .cloned()
        .unwrap_or_default();
    if let Some(server_data) = input.get("serverData").and_then(Value::as_object) {
        for (key, value) in server_data {
            merged.insert(key.clone(), value.clone());
        }
    }
    if let Some(local) = input.get("local").and_then(Value::as_object) {
        for key in ["me", "since", "lg", "cy", "wk", "fr", "bl"] {
            if let Some(value) = local.get(key) {
                merged.insert(key.to_owned(), value.clone());
            } else {
                merged.remove(key);
            }
        }
    }
    Value::Object(merged)
}

#[cfg(test)]
mod account_sync_tests {
    use super::{
        merge_conflict_state, sanitize_guest_xp_history, should_adopt_server_state,
        syncable_account_state,
    };
    use serde_json::json;

    #[test]
    fn syncable_state_removes_server_mirrors_and_caps_learning_events() {
        let events: Vec<_> = (0..305).map(|n| json!({"id":n})).collect();
        let state = syncable_account_state(&json!({
            "state":{
                "me":{"name":"Player"},"since":"date","lg":4,"cy":3,
                "lres":{},"fr":["friend"],"bl":["blocked"],"rp":[],"cl":{},"myclan":{},
                "xp":100,"learning":{"events":events}
            }
        }));
        assert!(state.get("me").is_none());
        assert!(state.get("lg").is_none());
        assert_eq!(state["xp"],100);
        assert_eq!(state["learning"]["events"].as_array().unwrap().len(),300);
        assert_eq!(state["learning"]["events"][0]["id"],5);
    }

    #[test]
    fn server_state_adoption_requires_a_newer_version_without_losing_local_xp() {
        assert_eq!(should_adopt_server_state(&json!({
            "server":{"version":4,"data":{"xp":100}},
            "local":{"xp":80},"localVersion":3
        })),true);
        assert_eq!(should_adopt_server_state(&json!({
            "server":{"version":4,"data":{"xp":70}},
            "local":{"xp":80},"localVersion":3
        })),false);
        assert_eq!(should_adopt_server_state(&json!({
            "server":{"version":2,"data":{"xp":100}},
            "local":{"xp":80},"localVersion":3
        })),false);
        assert_eq!(should_adopt_server_state(&json!({
            "server":{"version":2,"data":{"xp":100}},
            "local":null,"localVersion":3
        })),true);
    }

    #[test]
    fn guest_xp_history_is_validated_and_capped() {
        assert_eq!(
            sanitize_guest_xp_history(&json!({
                "history":{
                    "2027-01-01":4500.9,
                    "2027-01-02":0,
                    "bad-date":500,
                    "2027-01-03":-1
                }
            })),
            json!({"2027-01-01":4000.0})
        );
    }

    #[test]
    fn conflict_merge_uses_server_progress_but_keeps_local_mirrors() {
        assert_eq!(
            merge_conflict_state(&json!({
                "local":{"xp":10,"me":{"name":"local"},"wk":2,"fr":["friend"]},
                "serverData":{"xp":20,"me":{"name":"server"},"wk":5,"fr":["server-friend"],"learning":{}}
            })),
            json!({
                "xp":20,"me":{"name":"local"},"wk":2,"fr":["friend"],"learning":{}
            })
        );
    }
}

fn is_guest_session(input: &Value) -> Value {
    json!(!truthy(input)
        || input.get("provider").and_then(Value::as_str) == Some("guest")
        || input.get("id").and_then(Value::as_str) == Some("guest"))
}

fn session_store_key(input: &Value) -> Value {
    if !truthy(input) || input.get("id").and_then(Value::as_str) == Some("guest") {
        return json!("cq2");
    }
    let suffix = input
        .get("id")
        .map(js_string)
        .unwrap_or_else(|| "undefined".to_owned());
    json!(format!("cq2_{suffix}"))
}

fn google_client_session(input: &Value) -> Value {
    let user = input.get("user").unwrap_or(&Value::Null);
    let mut session = Map::new();
    if let Some(id) = user.get("id") {
        session.insert("id".to_owned(), id.clone());
    }
    let name = user.get("name").filter(|value| truthy(value))
        .or_else(|| user.get("email"));
    if let Some(name) = name {
        session.insert("name".to_owned(), name.clone());
    }
    if let Some(email) = user.get("email") {
        session.insert("email".to_owned(), email.clone());
    }
    if let Some(picture) = user.get("picture") {
        session.insert("pic".to_owned(), picture.clone());
    }
    session.insert("provider".to_owned(), json!("google"));
    Value::Object(session)
}

#[cfg(test)]
mod session_state_tests {
    use super::{google_client_session, is_guest_session, session_store_key};
    use serde_json::json;

    #[test]
    fn guest_detection_and_course_state_keys_match_the_browser_contract() {
        assert_eq!(is_guest_session(&json!(null)), true);
        assert_eq!(is_guest_session(&json!({"id":"guest"})), true);
        assert_eq!(is_guest_session(&json!({"provider":"guest","id":"temporary"})), true);
        assert_eq!(is_guest_session(&json!({"id":"user-1","provider":"google"})), false);
        assert_eq!(session_store_key(&json!(null)), "cq2");
        assert_eq!(session_store_key(&json!({"id":"guest"})), "cq2");
        assert_eq!(session_store_key(&json!({"id":"user-1"})), "cq2_user-1");
        assert_eq!(session_store_key(&json!({})), "cq2_undefined");
    }

    #[test]
    fn google_session_projection_preserves_server_profile_fields() {
        let session = google_client_session(&json!({
            "user": {
                "id":"user-1",
                "name":"",
                "email":"learner@example.test",
                "picture":"https://example.test/avatar.png"
            }
        }));
        assert_eq!(session, json!({
            "id":"user-1",
            "name":"learner@example.test",
            "email":"learner@example.test",
            "pic":"https://example.test/avatar.png",
            "provider":"google"
        }));
    }
}

fn xp_queue(input: &Value) -> serde_json::Map<String, Value> {
    input.get("queue").and_then(Value::as_object).cloned().unwrap_or_default()
}

fn xp_queue_number(queue: &serde_json::Map<String, Value>, key: &str) -> i64 {
    queue.get(key)
        .map(|value| number(Some(value)))
        .filter(|value| value.is_finite() && *value > 0.0)
        .unwrap_or(0.0)
        .min(i64::MAX as f64) as i64
}

fn queue_xp(input: &Value) -> Value {
    let mut queue = xp_queue(input);
    let amount = number(input.get("amount"));
    if amount.is_finite() && amount > 0.0 {
        let amount = amount.floor().min(1_000_000.0) as i64;
        let pending = xp_queue_number(&queue, "pending").saturating_add(amount);
        queue.insert("pending".to_owned(), json!(pending));
    }
    Value::Object(queue)
}

fn prepare_xp_batch(input: &Value) -> Value {
    let mut queue = xp_queue(input);
    let max = input.get("max")
        .map(|value| number(Some(value)))
        .filter(|value| value.is_finite() && *value >= 1.0)
        .unwrap_or(600.0)
        .min(100_000.0) as i64;

    if let Some(inflight) = queue.get("inflight").filter(|value| value.is_object()).cloned() {
        return json!({ "queue": Value::Object(queue), "batch": inflight });
    }

    let pending = xp_queue_number(&queue, "pending");
    if pending <= 0 {
        return json!({ "queue": Value::Object(queue), "batch": Value::Null });
    }

    let amount = pending.min(max);
    let sequence = xp_queue_number(&queue, "seq").saturating_add(1).max(1);
    let batch = json!({ "seq": sequence, "xp": amount });
    queue.insert("pending".to_owned(), json!(pending - amount));
    queue.insert("seq".to_owned(), json!(sequence));
    queue.insert("inflight".to_owned(), batch.clone());
    json!({ "queue": Value::Object(queue), "batch": batch })
}

fn settle_xp_batch(input: &Value) -> Value {
    let mut queue = xp_queue(input);
    let expected = input.get("seq").and_then(Value::as_i64);
    let actual = queue.get("inflight")
        .and_then(|batch| batch.get("seq"))
        .and_then(Value::as_i64);
    if expected.is_some() && expected == actual {
        queue.insert("inflight".to_owned(), Value::Null);
    }
    Value::Object(queue)
}

#[cfg(test)]
mod xp_queue_tests {
    use super::{prepare_xp_batch, queue_xp, settle_xp_batch};
    use serde_json::{json, Value};

    #[test]
    fn queues_integer_xp_without_touching_an_inflight_batch() {
        let initial = queue_xp(&json!({"queue":{"pending":4},"amount":2.9}));
        assert_eq!(initial["pending"], 6);
        let prepared = prepare_xp_batch(&json!({"queue":initial,"max":600}));
        assert_eq!(prepared["batch"]["seq"], 1);
        assert_eq!(prepared["batch"]["xp"], 6);
        assert_eq!(prepared["queue"]["pending"], 0);

        let queued = queue_xp(&json!({"queue":prepared["queue"],"amount":9}));
        let still_inflight = prepare_xp_batch(&json!({"queue":queued,"max":600}));
        assert_eq!(still_inflight["batch"]["seq"], 1);
        assert_eq!(still_inflight["batch"]["xp"], 6);
        assert_eq!(still_inflight["queue"]["pending"], 9);
    }

    #[test]
    fn batches_respect_the_limit_and_acknowledgement_preserves_pending_xp() {
        let prepared = prepare_xp_batch(&json!({"queue":{"pending":1250},"max":600}));
        assert_eq!(prepared["batch"]["xp"], 600);
        assert_eq!(prepared["queue"]["pending"], 650);

        let acknowledged = settle_xp_batch(&json!({"queue":prepared["queue"],"seq":1}));
        let next = prepare_xp_batch(&json!({"queue":acknowledged,"max":600}));
        assert_eq!(next["batch"]["seq"], 2);
        assert_eq!(next["batch"]["xp"], 600);
        assert_eq!(next["queue"]["pending"], 50);
    }

    #[test]
    fn discarding_a_permanently_rejected_batch_keeps_later_xp() {
        let prepared = prepare_xp_batch(&json!({"queue":{"pending":20},"max":600}));
        let with_more = queue_xp(&json!({"queue":prepared["queue"],"amount":7}));
        let discarded = settle_xp_batch(&json!({"queue":with_more,"seq":1}));
        assert_eq!(discarded["pending"], 7);
        assert_eq!(discarded["inflight"], Value::Null);
    }
}


fn preference_defaults(input: &Value) -> Value {
    let lang = input
        .get("defaultLanguage")
        .and_then(Value::as_str)
        .filter(|value| !value.is_empty())
        .unwrap_or("es");
    let translation_url = input
        .get("defaultTranslationUrl")
        .and_then(Value::as_str)
        .unwrap_or("");

    json!({
        "sfx": 1,
        "music": 1,
        "anim": 1,
        "msg": 1,
        "ai": 1,
        "theme": "auto",
        "url": "",
        "model": "",
        "key": "",
        "lang": lang,
        "translationUrl": translation_url
    })
}

fn normalize_preferences(input: &Value) -> Value {
    let defaults = preference_defaults(input);
    let mut output = defaults.as_object().cloned().unwrap_or_default();

    let Some(saved) = input.get("saved").and_then(Value::as_object) else {
        return Value::Object(output);
    };

    for (key, value) in saved {
        match key.as_str() {
            "sfx" | "music" | "anim" | "msg" | "ai" => {
                let normalized = match value {
                    Value::Bool(flag) => Some(json!(u8::from(*flag))),
                    Value::Number(number)
                        if number.as_f64().is_some_and(|number| number == 0.0 || number == 1.0) =>
                    {
                        Some(value.clone())
                    }
                    _ => None,
                };
                if let Some(normalized) = normalized {
                    output.insert(key.clone(), normalized);
                }
            }
            "theme" | "url" | "model" | "key" | "lang" | "translationUrl" => {
                let max_bytes = match key.as_str() {
                    "key" => 4096,
                    "url" | "translationUrl" => 2048,
                    "lang" => 64,
                    "theme" => 80,
                    _ => 128,
                };
                if let Some(text) = value.as_str().filter(|text| text.len() <= max_bytes) {
                    output.insert(key.clone(), json!(text));
                }
            }
            // Preserve forward-compatible preferences written by newer clients.
            _ => {
                output.insert(key.clone(), value.clone());
            }
        }
    }

    Value::Object(output)
}

fn merge_preferences(input: &Value) -> Value {
    let mut merged = input
        .get("current")
        .and_then(Value::as_object)
        .cloned()
        .unwrap_or_default();

    if let Some(patch) = input.get("patch").and_then(Value::as_object) {
        for (key, value) in patch {
            merged.insert(key.clone(), value.clone());
        }
    }

    normalize_preferences(&json!({
        "saved": Value::Object(merged),
        "defaultLanguage": input.get("defaultLanguage").and_then(Value::as_str).unwrap_or("es"),
        "defaultTranslationUrl": input.get("defaultTranslationUrl").and_then(Value::as_str).unwrap_or("")
    }))
}

#[cfg(test)]
mod preference_tests {
    use super::{merge_preferences, normalize_preferences};
    use serde_json::json;

    #[test]
    fn defaults_match_existing_client_preferences() {
        let value = normalize_preferences(&json!({
            "defaultLanguage": "es-MX",
            "defaultTranslationUrl": "/api/translation"
        }));
        assert_eq!(value["sfx"], 1);
        assert_eq!(value["music"], 1);
        assert_eq!(value["anim"], 1);
        assert_eq!(value["msg"], 1);
        assert_eq!(value["ai"], 1);
        assert_eq!(value["theme"], "auto");
        assert_eq!(value["lang"], "es-MX");
        assert_eq!(value["translationUrl"], "/api/translation");
    }

    #[test]
    fn saved_values_override_defaults_and_invalid_values_fall_back() {
        let value = normalize_preferences(&json!({
            "saved": {
                "sfx": 0,
                "music": false,
                "anim": 2,
                "theme": "dark",
                "lang": "fr",
                "key": "secret"
            },
            "defaultLanguage": "es"
        }));
        assert_eq!(value["sfx"], 0);
        assert_eq!(value["music"], 0);
        assert_eq!(value["anim"], 1);
        assert_eq!(value["theme"], "dark");
        assert_eq!(value["lang"], "fr");
        assert_eq!(value["key"], "secret");
    }

    #[test]
    fn patch_updates_only_requested_preferences() {
        let value = merge_preferences(&json!({
            "current": {"sfx": 1, "music": 0, "theme": "auto", "lang": "es"},
            "patch": {"sfx": false, "theme": "dark"},
            "defaultLanguage": "es"
        }));
        assert_eq!(value["sfx"], 0);
        assert_eq!(value["music"], 0);
        assert_eq!(value["theme"], "dark");
        assert_eq!(value["lang"], "es");
    }

    #[test]
    fn overlong_values_are_ignored() {
        let value = normalize_preferences(&json!({
            "saved": {"theme": "x".repeat(100), "key": "k".repeat(5000)},
            "defaultLanguage": "es"
        }));
        assert_eq!(value["theme"], "auto");
        assert_eq!(value["key"], "");
    }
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
pub unsafe extern "C" fn duel_expression_json(pointer: u32, length: u32) -> u64 {
    output_json(&duel_expression(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// Input must point to valid UTF-8 JSON of the declared length.
pub unsafe extern "C" fn syncable_account_state_json(pointer: u32, length: u32) -> u64 {
    output_json(&syncable_account_state(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// Input must point to valid UTF-8 JSON of the declared length.
pub unsafe extern "C" fn should_adopt_server_state_json(pointer: u32, length: u32) -> u64 {
    output_json(&should_adopt_server_state(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// Input must point to valid UTF-8 JSON of the declared length.
pub unsafe extern "C" fn sanitize_guest_xp_history_json(pointer: u32, length: u32) -> u64 {
    output_json(&sanitize_guest_xp_history(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// Input must point to valid UTF-8 JSON of the declared length.
pub unsafe extern "C" fn merge_conflict_state_json(pointer: u32, length: u32) -> u64 {
    output_json(&merge_conflict_state(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// Input must point to valid UTF-8 JSON of the declared length.
pub unsafe extern "C" fn merge_league_settlement_json(pointer: u32, length: u32) -> u64 {
    output_json(&merge_league_settlement(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// Input must point to valid UTF-8 JSON of the declared length.
pub unsafe extern "C" fn append_learning_event_json(pointer: u32, length: u32) -> u64 {
    output_json(&append_learning_event(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// Input must point to valid UTF-8 JSON of the declared length.
pub unsafe extern "C" fn normalize_api_response_json(pointer: u32, length: u32) -> u64 {
    output_json(&normalize_api_response(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// Input must point to valid UTF-8 JSON of the declared length.
pub unsafe extern "C" fn is_guest_session_json(pointer: u32, length: u32) -> u64 {
    output_json(&is_guest_session(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// Input must point to valid UTF-8 JSON of the declared length.
pub unsafe extern "C" fn session_store_key_json(pointer: u32, length: u32) -> u64 {
    output_json(&session_store_key(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// Input must point to valid UTF-8 JSON of the declared length.
pub unsafe extern "C" fn google_client_session_json(pointer: u32, length: u32) -> u64 {
    output_json(&google_client_session(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// Input must point to valid UTF-8 JSON of the declared length.
pub unsafe extern "C" fn queue_xp_json(pointer: u32, length: u32) -> u64 {
    output_json(&queue_xp(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// Input must point to valid UTF-8 JSON of the declared length.
pub unsafe extern "C" fn prepare_xp_batch_json(pointer: u32, length: u32) -> u64 {
    output_json(&prepare_xp_batch(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// Input must point to valid UTF-8 JSON of the declared length.
pub unsafe extern "C" fn settle_xp_batch_json(pointer: u32, length: u32) -> u64 {
    output_json(&settle_xp_batch(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// \`pointer\` must reference \`length\` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn normalize_preferences_json(pointer: u32, length: u32) -> u64 {
    output_json(&normalize_preferences(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// \`pointer\` must reference \`length\` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn merge_preferences_json(pointer: u32, length: u32) -> u64 {
    output_json(&merge_preferences(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn lesson_models_json(pointer: u32, length: u32) -> u64 {
    output_json(&lesson_models(&input_json(pointer, length)))
}

pub fn weak_topics(input: &Value) -> Value {
    let Some(topics) = input.get("topics").and_then(Value::as_array) else {
        return Value::Array(Vec::new());
    };
    let limit = input
        .get("limit")
        .map(|value| number(Some(value)))
        .unwrap_or(5.0);
    let filtered = topics
        .iter()
        .filter(|topic| {
            field_number(topic, "priority") >= 0.36 && field_number(topic, "evidence") >= 3.0
        })
        .collect::<Vec<_>>();
    let end = if limit.is_nan() || limit == 0.0 {
        0
    } else if limit.is_sign_negative() {
        (filtered.len() as f64 + limit.trunc()).clamp(0.0, filtered.len() as f64) as usize
    } else {
        limit.min(filtered.len() as f64).trunc() as usize
    };
    Value::Array(filtered.into_iter().take(end).cloned().collect())
}

pub fn due_topics(input: &Value) -> Value {
    let Some(topics) = input.get("topics").and_then(Value::as_array) else {
        return Value::Array(Vec::new());
    };
    Value::Array(
        topics
            .iter()
            .filter(|topic| {
                topic.get("due").is_some_and(truthy)
                    && field_number(topic, "priority") < 0.36
                    && field_number(topic, "evidence") >= 3.0
            })
            .cloned()
            .collect(),
    )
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
pub unsafe extern "C" fn weak_topics_json(pointer: u32, length: u32) -> u64 {
    output_json(&weak_topics(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn due_topics_json(pointer: u32, length: u32) -> u64 {
    output_json(&due_topics(&input_json(pointer, length)))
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
pub unsafe extern "C" fn build_learning_event_json(pointer: u32, length: u32) -> u64 {
    output_json(&build_learning_event(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn trim_learning_history_json(pointer: u32, length: u32) -> u64 {
    output_json(&trim_learning_history(&input_json(pointer, length)))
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
pub unsafe extern "C" fn grade_lesson_answer_json(pointer: u32, length: u32) -> u64 {
    output_json(&grade_lesson_answer(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn aggregate_lesson_completion_json(pointer: u32, length: u32) -> u64 {
    output_json(&aggregate_lesson_completion(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn normalize_code_output_json(pointer: u32, length: u32) -> u64 {
    output_json(&json!(normalize_code_output(&input_json(pointer, length))))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn fresh_theory_card_json(pointer: u32, length: u32) -> u64 {
    let _ = input_json(pointer, length);
    output_json(&fresh_theory_card())
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn theory_card_json(pointer: u32, length: u32) -> u64 {
    output_json(&theory_card(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn review_theory_card_json(pointer: u32, length: u32) -> u64 {
    output_json(&review_theory_card(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn grade_theory_session_json(pointer: u32, length: u32) -> u64 {
    output_json(&grade_theory_session(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn build_theory_session_json(pointer: u32, length: u32) -> u64 {
    output_json(&build_theory_session(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn count_theory_json(pointer: u32, length: u32) -> u64 {
    output_json(&count_theory(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn select_adaptive_exercise_json(pointer: u32, length: u32) -> u64 {
    output_json(&select_adaptive_exercise(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn tune_lesson_exercises_json(pointer: u32, length: u32) -> u64 {
    output_json(&tune_lesson_exercises(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn achievement_stats_json(pointer: u32, length: u32) -> u64 {
    output_json(&achievement_stats(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn filter_achievements_json(pointer: u32, length: u32) -> u64 {
    output_json(&filter_achievements(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn initialize_local_state_json(pointer: u32, length: u32) -> u64 {
    output_json(&initialize_local_state(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn achievement_condition_json(pointer: u32, length: u32) -> u64 {
    output_json(&achievement_condition(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn achievement_status_json(pointer: u32, length: u32) -> u64 {
    output_json(&achievement_status(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn evaluate_achievements_json(pointer: u32, length: u32) -> u64 {
    output_json(&evaluate_achievements(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn coach_facts_json(pointer: u32, length: u32) -> u64 {
    output_json(&coach_facts(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn local_study_plan_json(pointer: u32, length: u32) -> u64 {
    output_json(&local_study_plan(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn rollover_state_json(pointer: u32, length: u32) -> u64 {
    output_json(&rollover_state(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn migrate_xp_history_json(pointer: u32, length: u32) -> u64 {
    output_json(&migrate_xp_history(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn matches_code_output_json(pointer: u32, length: u32) -> u64 {
    let input = input_json(pointer, length);
    output_json(&json!(matches_code_output(
        input.get("output").unwrap_or(&Value::Null),
        input.get("expected").unwrap_or(&Value::Null)
    )))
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
pub unsafe extern "C" fn course_outline_json(pointer: u32, length: u32) -> u64 {
    output_json(&course_outline(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn revision_unit_3_report_json(pointer: u32, length: u32) -> u64 {
    output_json(&revision_unit_3_report(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn arrange_exercises_json(pointer: u32, length: u32) -> u64 {
    output_json(&arrange_exercises(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn interleave_challenges_json(pointer: u32, length: u32) -> u64 {
    output_json(&interleave_challenges(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn prepare_lesson_session_json(pointer: u32, length: u32) -> u64 {
    output_json(&prepare_lesson_session(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn daily_challenge_ids_json(pointer: u32, length: u32) -> u64 {
    output_json(&daily_challenge_ids(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn daily_quests_json(pointer: u32, length: u32) -> u64 {
    output_json(&daily_quests(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn sync_daily_quests_json(pointer: u32, length: u32) -> u64 {
    output_json(&sync_daily_quests(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn claim_daily_quest_json(pointer: u32, length: u32) -> u64 {
    output_json(&claim_daily_quest(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn gain_xp_json(pointer: u32, length: u32) -> u64 {
    output_json(&gain_xp(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn gain_gems_json(pointer: u32, length: u32) -> u64 {
    output_json(&gain_gems(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn track_progress_json(pointer: u32, length: u32) -> u64 {
    output_json(&track_progress(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn ensure_battle_pass_json(pointer: u32, length: u32) -> u64 {
    output_json(&ensure_battle_pass(&input_json(pointer, length)))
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
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn score_config_json(pointer: u32, length: u32) -> u64 {
    let _ = input_json(pointer, length);
    output_json(&score_config())
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn render_app_shell_json(pointer: u32, length: u32) -> u64 {
    let _ = input_json(pointer, length);
    output_json(&render_app_shell())
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn render_stats_json(pointer: u32, length: u32) -> u64 {
    output_json(&render_stats(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn country_catalog_json(_pointer: u32, _length: u32) -> u64 {
    output_json(&country_catalog())
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn country_lookup_json(pointer: u32, length: u32) -> u64 {
    output_json(&country_lookup(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn country_flag_json(pointer: u32, length: u32) -> u64 {
    output_json(&country_flag(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// The input pointer and length must reference valid UTF-8 JSON.
pub unsafe extern "C" fn league_catalog_json(_pointer: u32, _length: u32) -> u64 {
    output_json(&league_catalog())
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn league_standing_json(pointer: u32, length: u32) -> u64 {
    output_json(&league_standing(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn league_cycle_json(pointer: u32, length: u32) -> u64 {
    output_json(&league_cycle(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// The input pointer and length must reference valid UTF-8 JSON.
pub unsafe extern "C" fn monthly_challenges_catalog_json(_pointer: u32, _length: u32) -> u64 {
    output_json(&monthly_challenges_catalog())
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn render_banner_json(pointer: u32, length: u32) -> u64 {
    output_json(&render_banner(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn render_quests_json(pointer: u32, length: u32) -> u64 {
    output_json(&render_quests(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn render_league_json(pointer: u32, length: u32) -> u64 {
    output_json(&render_league(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn render_path_pop_json(pointer: u32, length: u32) -> u64 {
    output_json(&render_path_pop(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn render_path_skip_json(pointer: u32, length: u32) -> u64 {
    output_json(&render_path_skip(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn render_quiz_question_json(pointer: u32, length: u32) -> u64 {
    output_json(&render_quiz_question(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn render_quiz_feedback_json(pointer: u32, length: u32) -> u64 {
    output_json(&render_quiz_feedback(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn render_quiz_finish_json(pointer: u32, length: u32) -> u64 {
    output_json(&render_quiz_finish(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn render_theory_card_json(pointer: u32, length: u32) -> u64 {
    output_json(&render_theory_card(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn render_theory_end_json(pointer: u32, length: u32) -> u64 {
    output_json(&render_theory_end(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn render_skip_intro_json(pointer: u32, length: u32) -> u64 {
    output_json(&render_skip_intro(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn path_stage_view_json(pointer: u32, length: u32) -> u64 {
    output_json(&path_stage_view(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn path_node_status_json(pointer: u32, length: u32) -> u64 {
    output_json(&path_node_status(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn render_path_unit_json(pointer: u32, length: u32) -> u64 {
    output_json(&render_path_unit(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn render_next_stage_json(pointer: u32, length: u32) -> u64 {
    output_json(&render_next_stage(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn render_previous_stage_json(pointer: u32, length: u32) -> u64 {
    let input = input_json(pointer, length);
    output_json(&render_previous_stage(
        input.get("stage").unwrap_or(&Value::Null),
    ))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn practice_home_model_json(pointer: u32, length: u32) -> u64 {
    output_json(&practice_home_model(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn render_practice_home_json(pointer: u32, length: u32) -> u64 {
    output_json(&render_practice_home(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn render_challenges_json(pointer: u32, length: u32) -> u64 {
    output_json(&render_challenges(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn render_achievements_shell_json(pointer: u32, length: u32) -> u64 {
    output_json(&render_achievements_shell(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn render_achievement_results_json(pointer: u32, length: u32) -> u64 {
    output_json(&render_achievement_results(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn render_settings_json(pointer: u32, length: u32) -> u64 {
    output_json(&render_settings(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn render_guide_json(pointer: u32, length: u32) -> u64 {
    output_json(&render_guide(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn render_guide_body_json(pointer: u32, length: u32) -> u64 {
    output_json(&render_guide_body(&input_json(pointer, length)))
}

#[no_mangle]
pub unsafe extern "C" fn filter_guide_content_json(pointer: u32, length: u32) -> u64 {
    output_json(&filter_guide_content(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn render_profile_json(pointer: u32, length: u32) -> u64 {
    output_json(&render_profile(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn profile_defaults_json(pointer: u32, length: u32) -> u64 {
    output_json(&profile_defaults(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn profile_avatar_json(pointer: u32, length: u32) -> u64 {
    output_json(&profile_avatar(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn profile_avatar_payload_json(pointer: u32, length: u32) -> u64 {
    output_json(&profile_avatar_payload(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn normalize_profile_save_json(pointer: u32, length: u32) -> u64 {
    output_json(&normalize_profile_save(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn profile_statistics_json(pointer: u32, length: u32) -> u64 {
    output_json(&profile_statistics(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn render_profile_people_json(pointer: u32, length: u32) -> u64 {
    output_json(&render_profile_people(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn render_profile_editor_json(pointer: u32, length: u32) -> u64 {
    output_json(&render_profile_editor(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn shop_catalog_json(_pointer: u32, _length: u32) -> u64 {
    output_json(&shop_catalog())
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn shop_item_json(pointer: u32, length: u32) -> u64 {
    output_json(&shop_item(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn shop_item_view_json(pointer: u32, length: u32) -> u64 {
    output_json(&shop_item_view(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn shop_store_view_json(pointer: u32, length: u32) -> u64 {
    output_json(&shop_store_view(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn shop_reward_json(pointer: u32, length: u32) -> u64 {
    output_json(&shop_reward(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn shop_rotation_json(pointer: u32, length: u32) -> u64 {
    output_json(&shop_rotation(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn shop_pass_view_json(pointer: u32, length: u32) -> u64 {
    output_json(&shop_pass_view(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn apply_shop_action_json(pointer: u32, length: u32) -> u64 {
    output_json(&apply_shop_action(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// The input pointer and length are ignored.
pub unsafe extern "C" fn secret_gem_reward_json(_pointer: u32, _length: u32) -> u64 {
    output_json(&secret_gem_reward())
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn secret_discovery_json(pointer: u32, length: u32) -> u64 {
    output_json(&secret_discovery(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn render_shop_json(pointer: u32, length: u32) -> u64 {
    output_json(&render_shop(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn render_leagues_json(pointer: u32, length: u32) -> u64 {
    output_json(&render_leagues(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn render_league_group_json(pointer: u32, length: u32) -> u64 {
    output_json(&render_league_group(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn league_group_model_json(pointer: u32, length: u32) -> u64 {
    output_json(&league_group_model(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn render_league_board_json(pointer: u32, length: u32) -> u64 {
    output_json(&render_league_board(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn league_board_model_json(pointer: u32, length: u32) -> u64 {
    output_json(&league_board_model(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn render_clans_json(pointer: u32, length: u32) -> u64 {
    output_json(&render_clans(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn clan_member_ranking_json(pointer: u32, length: u32) -> u64 {
    output_json(&clan_member_ranking(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn render_clan_chat_shell_json(_pointer: u32, _length: u32) -> u64 {
    output_json(&render_clan_chat_shell())
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn render_clan_chat_messages_json(pointer: u32, length: u32) -> u64 {
    output_json(&render_clan_chat_messages(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn render_clan_war_json(pointer: u32, length: u32) -> u64 {
    output_json(&render_clan_war(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn render_duel_json(pointer: u32, length: u32) -> u64 {
    output_json(&render_duel(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn render_onboarding_step_json(pointer: u32, length: u32) -> u64 {
    output_json(&render_onboarding_step(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn render_intro_shell_json(pointer: u32, length: u32) -> u64 {
    output_json(&render_intro_shell(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn render_intro_dots_json(pointer: u32, length: u32) -> u64 {
    output_json(&render_intro_dots(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn render_league_result_json(pointer: u32, length: u32) -> u64 {
    output_json(&render_league_result(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn league_result_presentation_json(pointer: u32, length: u32) -> u64 {
    output_json(&league_result_presentation(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn render_score_scene_json(pointer: u32, length: u32) -> u64 {
    output_json(&render_score_scene(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn render_score_overlay_json(pointer: u32, length: u32) -> u64 {
    output_json(&render_score_overlay(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn render_language_picker_shell_json(pointer: u32, length: u32) -> u64 {
    output_json(&render_language_picker_shell(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn render_language_options_json(pointer: u32, length: u32) -> u64 {
    output_json(&render_language_options(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn render_toast_json(pointer: u32, length: u32) -> u64 {
    output_json(&render_toast(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn render_header_pop_json(pointer: u32, length: u32) -> u64 {
    output_json(&render_header_pop(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn render_boot_error_json(pointer: u32, length: u32) -> u64 {
    output_json(&render_boot_error(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn render_lesson_summary_json(pointer: u32, length: u32) -> u64 {
    output_json(&render_lesson_summary(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn week_activity_days_json(pointer: u32, length: u32) -> u64 {
    output_json(&week_activity_days(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn lesson_summary_copy_json(pointer: u32, length: u32) -> u64 {
    output_json(&lesson_summary_copy(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn lesson_summary_steps_json(pointer: u32, length: u32) -> u64 {
    output_json(&lesson_summary_steps(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn render_exercise_widget_json(pointer: u32, length: u32) -> u64 {
    output_json(&render_exercise_widget(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn render_code_exercise_json(pointer: u32, length: u32) -> u64 {
    output_json(&render_code_exercise(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn render_slide_graph_json(pointer: u32, length: u32) -> u64 {
    output_json(&render_slide_graph(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn render_xp_chart_json(pointer: u32, length: u32) -> u64 {
    output_json(&render_xp_chart(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn render_xp_panel_json(pointer: u32, length: u32) -> u64 {
    output_json(&render_xp_panel(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn render_league_badge_json(pointer: u32, length: u32) -> u64 {
    output_json(&render_league_badge(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn render_difficulty_face_json(pointer: u32, length: u32) -> u64 {
    output_json(&render_difficulty_face(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn social_ui_json(pointer: u32, length: u32) -> u64 {
    output_json(&social_ui(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn iso_helpers_json(pointer: u32, length: u32) -> u64 {
    output_json(&iso_helpers(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn game_sprite_draw_json(pointer: u32, length: u32) -> u64 {
    output_json(&game_sprite_draw(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn intro_draw_json(pointer: u32, length: u32) -> u64 {
    output_json(&intro_draw(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn intro_geometry_plot_json(pointer: u32, length: u32) -> u64 {
    output_json(&intro_geometry_plot(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn pixel_draw_json(pointer: u32, length: u32) -> u64 {
    output_json(&pixel_draw(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn game_timers_json(pointer: u32, length: u32) -> u64 {
    output_json(&game_timers(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn render_game_stage_json(pointer: u32, length: u32) -> u64 {
    output_json(&render_game_stage(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn render_game_controls_json(pointer: u32, length: u32) -> u64 {
    output_json(&render_game_controls(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn game_fx_burst_json(pointer: u32, length: u32) -> u64 {
    output_json(&game_fx_burst(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn game_fx_step_json(pointer: u32, length: u32) -> u64 {
    output_json(&game_fx_step(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn advance_run_state_json(pointer: u32, length: u32) -> u64 {
    output_json(&advance_run_state(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn resolve_run_answer_json(pointer: u32, length: u32) -> u64 {
    output_json(&resolve_run_answer(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn advance_boss_hero_json(pointer: u32, length: u32) -> u64 {
    output_json(&advance_boss_hero(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn advance_boss_ai_json(pointer: u32, length: u32) -> u64 {
    output_json(&advance_boss_ai(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn advance_boss_combat_json(pointer: u32, length: u32) -> u64 {
    output_json(&advance_boss_combat(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn stun_boss_hero_json(pointer: u32, length: u32) -> u64 {
    output_json(&stun_boss_hero(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn advance_boss_finish_json(pointer: u32, length: u32) -> u64 {
    output_json(&advance_boss_finish(&input_json(pointer, length)))
}


#[no_mangle]
/// # Safety
/// \`pointer\` must reference \`length\` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn resolve_boss_answer_json(pointer: u32, length: u32) -> u64 {
    output_json(&resolve_boss_answer(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// \`pointer\` must reference \`length\` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn resume_boss_round_json(pointer: u32, length: u32) -> u64 {
    output_json(&resume_boss_round(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// \`pointer\` must reference \`length\` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn begin_boss_death_json(pointer: u32, length: u32) -> u64 {
    output_json(&begin_boss_death(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// \`pointer\` must reference \`length\` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn finish_boss_win_json(pointer: u32, length: u32) -> u64 {
    output_json(&finish_boss_win(&input_json(pointer, length)))
}


#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn person_sprite_json(pointer: u32, length: u32) -> u64 {
    output_json(&person_sprite(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn sky_gradient_json(pointer: u32, length: u32) -> u64 {
    output_json(&sky_gradient(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn sprite_enemy_box_json(pointer: u32, length: u32) -> u64 {
    output_json(&sprite_enemy_box(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// No input is read by this renderer.
pub unsafe extern "C" fn render_world_talk_shell_json(_: u32, _: u32) -> u64 {
    output_json(&render_world_talk_shell())
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn tutor_prompt_json(pointer: u32, length: u32) -> u64 {
    output_json(&tutor_prompt(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn tutor_error_message_json(pointer: u32, length: u32) -> u64 {
    output_json(&tutor_error_message(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn render_game_question_panel_json(pointer: u32, length: u32) -> u64 {
    output_json(&render_game_question_panel(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn render_game_feedback_panel_json(pointer: u32, length: u32) -> u64 {
    output_json(&render_game_feedback_panel(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn render_gate_json(pointer: u32, length: u32) -> u64 {
    output_json(&render_gate(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn render_landing_json(pointer: u32, length: u32) -> u64 {
    output_json(&render_landing(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn render_landing_google_json(pointer: u32, length: u32) -> u64 {
    output_json(&render_landing_google(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn render_player_json(pointer: u32, length: u32) -> u64 {
    output_json(&render_player(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn score_cost_json(pointer: u32, length: u32) -> u64 {
    output_json(&score_cost(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn score_level_json(pointer: u32, length: u32) -> u64 {
    output_json(&score_level(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn update_score_json(pointer: u32, length: u32) -> u64 {
    output_json(&update_score(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn my_courses_json(pointer: u32, length: u32) -> u64 {
    output_json(&my_courses(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn migrate_course_state_json(pointer: u32, length: u32) -> u64 {
    output_json(&migrate_course_state(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn compose_curriculum_json(pointer: u32, length: u32) -> u64 {
    output_json(&compose_curriculum(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// Input must point to valid UTF-8 JSON of the declared length.
pub unsafe extern "C" fn non_revealing_hint_json(pointer: u32, length: u32) -> u64 {
    output_json(&non_revealing_hint(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// Input must point to valid UTF-8 JSON of the declared length.
pub unsafe extern "C" fn hint_does_not_expose_explanation_json(pointer: u32, length: u32) -> u64 {
    output_json(&hint_does_not_expose_explanation(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// Input must point to valid UTF-8 JSON of the declared length.
pub unsafe extern "C" fn settle_lesson_json(pointer: u32, length: u32) -> u64 {
    output_json(&settle_lesson(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// Input must point to valid UTF-8 JSON of the declared length.
pub unsafe extern "C" fn evaluate_skip_log_json(pointer: u32, length: u32) -> u64 {
    output_json(&evaluate_skip_log(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// Input must point to valid UTF-8 JSON of the declared length.
pub unsafe extern "C" fn mark_lessons_done_json(pointer: u32, length: u32) -> u64 {
    output_json(&mark_lessons_done(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn pick_questions_json(pointer: u32, length: u32) -> u64 {
    output_json(&pick_questions(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn practice_heart_set_json(pointer: u32, length: u32) -> u64 {
    output_json(&practice_heart_set(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn create_placement_plan_json(pointer: u32, length: u32) -> u64 {
    output_json(&create_placement_plan(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn placement_progress_json(pointer: u32, length: u32) -> u64 {
    output_json(&placement_progress(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn placement_summary_json(pointer: u32, length: u32) -> u64 {
    output_json(&placement_summary(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn select_replacement_exercise_json(pointer: u32, length: u32) -> u64 {
    output_json(&select_replacement_exercise(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn section_skip_plan_json(pointer: u32, length: u32) -> u64 {
    output_json(&section_skip_plan(&input_json(pointer, length)))
}

#[no_mangle]
/// # Safety
/// `pointer` must reference `length` initialized bytes of valid UTF-8 JSON.
pub unsafe extern "C" fn section_skip_progress_plan_json(pointer: u32, length: u32) -> u64 {
    output_json(&section_skip_progress_plan(&input_json(pointer, length)))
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

#[no_mangle]
pub extern "C" fn iso_mix_component(from: f64, to: f64, amount: f64) -> f64 {
    from + (to - from) * amount
}

#[no_mangle]
pub extern "C" fn iso_smoothstep(edge0: f64, edge1: f64, value: f64) -> f64 {
    let amount = ((value - edge0) / (edge1 - edge0)).clamp(0.0, 1.0);
    amount * amount * (3.0 - 2.0 * amount)
}

#[no_mangle]
pub extern "C" fn game_clamp(value: f64, min: f64, max: f64) -> f64 {
    if value.is_nan() || min.is_nan() || max.is_nan() {
        return f64::NAN;
    }
    value.min(max).max(min)
}

#[no_mangle]
pub extern "C" fn sprite_shade_channel(channel: i32, factor: f64) -> i32 {
    ((f64::from(channel) * (1.0 + factor)) as i32).clamp(0, 255)
}

#[cfg(test)]
mod tests {
    use super::{
        achievement_condition, achievement_stats, apply_learning_event, arrange_exercises,
        bkt_update, build_learning_event, build_theory_session, claim_daily_quest, coach_facts,
        count_theory, country_catalog, country_flag, country_lookup, course_outline,
        daily_challenge_ids, daily_quests, days_until_recall, due_topics, ensure_battle_pass,
        evaluate_achievements, filter_achievements, fresh_theory_card, gain_gems, gain_xp,
        game_clamp, game_fx_burst, game_fx_step, initialize_local_state, interleave_challenges,
        game_sprite_draw, game_timers, intro_draw, intro_geometry_plot, iso_helpers, pixel_draw, iso_mix_component, iso_smoothstep, league_catalog, league_cycle, league_result_presentation,
        league_standing, lesson_models, lesson_statistics, local_study_plan, matches_code_output,
        migrate_xp_history, monthly_challenges_catalog, next_half_life, normalize_answer,
        normalize_code_output, normalize_profile_save, path_stage_view, person_sprite,
        pick_questions, profile_avatar, profile_avatar_payload, profile_defaults, recall_at,
        render_achievement_results, render_achievements_shell, render_app_shell, render_banner,
        render_boot_error, render_challenges, render_code_exercise, render_duel,
        render_difficulty_face, render_league_badge, render_exercise_widget, render_game_controls, render_game_feedback_panel,
        render_game_question_panel, render_game_stage, render_header_pop, render_intro_dots,
        render_intro_shell, render_language_options, render_language_picker_shell, render_league,
        render_league_result, render_lesson_summary, render_next_stage, render_onboarding_step,
        render_path_pop, render_path_skip, render_path_unit, render_practice_home,
        render_previous_stage, render_quests, render_quiz_feedback, render_quiz_finish,
        render_quiz_question, render_score_overlay, render_score_scene, render_skip_intro,
        render_slide_graph, render_stats, render_theory_card, render_theory_end, render_toast,
        render_world_talk_shell, review_theory_card, revision_unit_3_report, rollover_state, social_ui,
        score_level, secret_discovery, secret_gem_reward, section_skip_plan,
        select_adaptive_exercise, shop_catalog, shop_item, shop_reward, sky_gradient,
        sprite_enemy_box, sprite_shade_channel, sync_daily_quests, theory_card, track_progress,
        trim_learning_history, tutor_error_message, tutor_prompt, update_score, weak_topics,
    };
    use serde_json::{json, Value};
    use std::collections::HashSet;

    #[test]
    fn computes_isometric_blending_and_smooth_zone_transitions() {
        assert_eq!(iso_mix_component(0.5, 1.0, 0.25), 0.625);
        assert_eq!(iso_smoothstep(0.0, 1.0, -0.5), 0.0);
        assert_eq!(iso_smoothstep(0.0, 1.0, 0.5), 0.5);
        assert_eq!(iso_smoothstep(0.0, 1.0, 1.5), 1.0);
        assert!(iso_smoothstep(2.0, 2.0, 2.0).is_nan());
    }

    #[test]
    fn clamps_game_values_with_javascript_min_max_semantics() {
        assert_eq!(game_clamp(5.0, 0.0, 4.0), 4.0);
        assert_eq!(game_clamp(-5.0, 0.0, 4.0), 0.0);
        assert_eq!(game_clamp(5.0, 8.0, 4.0), 8.0);
        assert!(game_clamp(f64::NAN, 0.0, 1.0).is_nan());
        assert!(game_clamp(0.5, f64::NAN, 1.0).is_nan());
    }





    #[test]
    fn renders_isometric_box_faces_and_tracks_game_timers_in_rust() {
        let commands=iso_helpers(&json!({
            "operation":"box","x":10,"y":20,"a":8,"h":3,
            "color":[100,150,200],"ambient":[1,1,1]
        }));
        assert_eq!(commands.as_array().unwrap().len(),25);
        assert_eq!(commands[0],json!({"x":2.0,"y":17.0,"w":1.0,"h":3.0,"color":"rgb(80,120,160)"}));
        assert_eq!(commands[8],json!({"x":10.0,"y":21.0,"w":1.0,"h":3.0,"color":"rgb(62,93,124)"}));
        assert_eq!(commands[16],json!({"x":10.0,"y":13.0,"w":0.0,"h":1.0,"color":"rgb(100,150,200)"}));

        let mut state=json!({"now":0,"nextId":0,"items":[]});
        let first=game_timers(&json!({"action":"at","state":state,"seconds":2}));
        state=first["state"].clone();
        assert_eq!(first["id"],0);
        let second=game_timers(&json!({"action":"at","state":state,"seconds":1}));
        state=second["state"].clone();
        assert_eq!(second["id"],1);
        let early=game_timers(&json!({"action":"tick","state":state,"now":0.5}));
        state=early["state"].clone();
        assert_eq!(early["due"],json!([]));
        let due_second=game_timers(&json!({"action":"tick","state":state,"now":1}));
        state=due_second["state"].clone();
        assert_eq!(due_second["due"],json!([1]));
        let due_first=game_timers(&json!({"action":"tick","state":state,"now":2}));
        state=due_first["state"].clone();
        assert_eq!(due_first["due"],json!([0]));
        let cleared=game_timers(&json!({"action":"clear","state":state}));
        assert_eq!(cleared["state"]["items"],json!([]));
        assert_eq!(cleared["state"]["now"],2.0);
    }

    #[test]
    fn generates_pixel_art_geometry_and_sprite_cells_in_rust() {
        let rectangle=pixel_draw(&json!({"action":"rect","color":"red","x":1.9,"y":-2.9,"w":4,"h":5}));
        assert_eq!(rectangle,json!([{"x":1,"y":-2,"w":4.0,"h":5.0,"color":"red"}]));

        let disc=pixel_draw(&json!({"action":"disc","color":"white","cx":5,"cy":5,"r":2}));
        assert_eq!(disc.as_array().unwrap().len(),5);
        assert_eq!(disc[0]["x"],5);
        assert_eq!(disc[0]["y"],3);
        assert_eq!(disc[1]["x"],3);
        assert_eq!(disc[1]["w"],5.0);

        let bands=pixel_draw(&json!({"action":"bands","width":10,"height":6,"colors":["a","b"]}));
        assert_eq!(bands,json!([
            {"x":0,"y":0,"w":10.0,"h":4.0,"color":"a"},
            {"x":0,"y":3,"w":10.0,"h":4.0,"color":"b"}
        ]));

        let sprite=pixel_draw(&json!({
            "action":"sprite","rows":["ab",".b"],"palette":{"a":"red","b":"blue"},"x":4,"y":5
        }));
        assert_eq!(sprite,json!([
            {"x":4,"y":5,"w":1.0,"h":1.0,"color":"red"},
            {"x":5,"y":5,"w":1.0,"h":1.0,"color":"blue"},
            {"x":5,"y":6,"w":1.0,"h":1.0,"color":"blue"}
        ]));
    }


    #[test]
    fn samples_geometry_and_physics_intro_curves_in_rust() {
        let circle=intro_geometry_plot(&json!({"id":"ga-intro","mode":"known","t":0}));
        assert_eq!(circle.as_array().unwrap().len(),21);
        assert_eq!(circle[0],json!({"x":110.0,"y":45.0}));
        let polar=intro_geometry_plot(&json!({"id":"ga-polar","mode":"known","t":0}));
        assert_eq!(polar[0],json!({"x":114.0,"y":45.0}));
        let physics=intro_geometry_plot(&json!({"id":"fi-newton","mode":"known","t":0}));
        assert_eq!(physics[0],json!({"x":18.0,"y":15.0}));
        let program=intro_geometry_plot(&json!({"id":"pr-algoritmos","mode":"program","index":0,"t":0}));
        assert_eq!(program[0],json!({"x":18.0,"y":63.0}));
        let linear=intro_geometry_plot(&json!({"id":"al-sistemas","mode":"linear","index":0,"t":0}));
        assert_eq!(linear[0],json!({"x":18.0,"y":23.02}));
        assert!(intro_geometry_plot(&json!({"id":"ga-intro","mode":"known","t":-10}))
            .as_array().unwrap().is_empty());
    }

    #[test]
    fn generates_intro_sky_and_isometric_land_commands_in_rust() {
        let sky = intro_draw(&json!({"action":"sky","a":[0,10,20],"b":[90,100,110]}));
        let sky = sky.as_array().unwrap();
        assert_eq!(sky.len(),90);
        assert_eq!(sky[0],json!("rgb(0,10,20)"));
        assert_eq!(sky[45],json!("rgb(45,55,65)"));
        assert_eq!(sky[89],json!("rgb(89,99,109)"));

        let land = intro_draw(&json!({"action":"land","y0":40}));
        let land = land.as_array().unwrap();
        assert_eq!(land.len(),172);
        assert_eq!(land[0],json!({"x":0,"y":43,"width":8,"height":3,"color":[134,166,76]}));
        assert_eq!(land[1],json!({"x":16,"y":43,"width":8,"height":3,"color":[124,156,68]}));
        assert_eq!(land[11]["y"],47);
        assert_eq!(land[11]["x"],-8);
    }

    #[test]
    fn creates_adventure_sprite_draw_commands_in_rust() {
        let hero=game_sprite_draw(&json!({
            "action":"hero","x":10,"y":30,
            "avatar":{"skin":"#f2c6a0","hair":"#645040","shirt":"#c05030","style":0,"glass":0,"acc":1},
            "options":{"pose":"idle","dir":1}
        }));
        let hero=hero.as_array().unwrap();
        assert!(hero.len()>=20);
        assert!(hero.iter().any(|command|command["color"]=="#ffc800"));
        assert!(hero.iter().any(|command|command["color"]=="#f2c6a0"));
        let enemy=game_sprite_draw(&json!({
            "action":"enemy","kind":"golem","x":50,"y":80,
            "palette":{"body":"#999999","dark":"#333333","light":"#eeeeee","glow":"#ffcc00"},
            "options":{"state":"ask","t":0,"k":1,"dir":-1}
        }));
        assert!(enemy.as_array().unwrap().len()>=16);
        assert!(enemy.as_array().unwrap().iter().any(|command|command["color"]=="#ff4b4b"));
        let dead=game_sprite_draw(&json!({
            "action":"enemy","kind":"bird","x":50,"y":80,
            "palette":{"body":"#999999","dark":"#333333","beak":"#eeaa00"},
            "options":{"state":"dead","p":0.5}
        }));
        assert!(dead.as_array().unwrap().iter().all(|command|command["alpha"]==0.5));
        assert!(game_sprite_draw(&json!({"action":"bang","x":4,"y":8,"t":0})).as_array().unwrap().len()==4);
    }

    #[test]
    fn formats_social_helpers_and_isometric_palette_in_rust() {
        assert_eq!(social_ui(&json!({"action":"format","value":1234567.9})), json!("1,234,567"));
        assert_eq!(social_ui(&json!({"action":"hue","name":"Ana"})), json!(304));
        assert_eq!(social_ui(&json!({"action":"flag","code":"MX"})), json!("<i class=\"fg\" title=\"MX\">🇲🇽</i>"));
        assert_eq!(iso_helpers(&json!({"operation":"hex","value":"#a1B2c3"})), json!([161,178,195]));
        assert_eq!(
            iso_helpers(&json!({"operation":"palette","value":{"grass":"#78934b","stone":"#aaa79a"}})),
            json!({"grass":[120,147,75],"stone":[170,167,154]})
        );
    }

    #[test]
    fn renders_difficulty_faces_and_league_badges_in_rust() {
        let easy = render_difficulty_face(&json!({
            "difficulty":0,"size":48,"locked":false,"color":"#4cc9f0","name":"Fácil","id":"fc-test"
        }));
        assert!(easy.as_str().unwrap().contains("aria-label=\"Dificultad Fácil\""));
        assert!(easy.as_str().unwrap().contains("Q32 56 44 44"));
        let elite = render_difficulty_face(&json!({
            "difficulty":5,"size":52,"locked":true,"color":"#a855f7","name":"Élite","id":"fc-elite"
        }));
        assert!(elite.as_str().unwrap().contains("filter:grayscale(1) brightness(.62)"));
        assert!(elite.as_str().unwrap().contains("radialGradient id=\"fc-eliteg\""));
        assert!(render_difficulty_face(&json!({"difficulty":-1,"size":34}))
            .as_str().unwrap().contains("Logro secreto"));
        assert!(render_difficulty_face(&json!({"difficulty":8}))
            .get("error").is_some());

        let catalog = league_catalog();
        let leagues = catalog.as_array().unwrap();
        assert!(!leagues.is_empty());
        for (index, league) in leagues.iter().enumerate() {
            let badge = render_league_badge(&json!({
                "league":league,"index":index,"size":100,"id":format!("bd-test-{index}")
            }));
            let svg = badge.as_str().unwrap();
            assert!(svg.contains("viewBox=\"-14 -4 128 118\""));
            assert!(svg.contains(&format!("aria-label=\"Liga {}\"", league["name"].as_str().unwrap())));
            assert!(svg.contains("<path d=\"M50 6L88 18"));
        }
        let elite_badge = render_league_badge(&json!({
            "league":leagues[leagues.len()-1],"index":leagues.len()-1,"size":120,"id":"bd-elite"
        }));
        assert!(elite_badge.as_str().unwrap().contains("radialGradient id=\"bd-eliteg\""));
        assert!(render_league_badge(&json!({"league":{"name":"bad","pal":{},"emblem":"unknown"},"index":0}))
            .get("error").is_some());
    }

    #[test]
    fn computes_enemy_hitboxes_and_shaded_sprite_channels_in_rust() {
        assert_eq!(
            sprite_enemy_box(&json!({"kind":"golem"})),
            json!({"w":16.0,"h":17.0})
        );
        assert_eq!(
            sprite_enemy_box(&json!({"kind":"beast","k":2.3})),
            json!({"w":59.8,"h":32.199999999999996})
        );
        assert_eq!(
            sprite_enemy_box(&json!({"kind":"unknown"})),
            json!({"error":"Tipo de enemigo no válido."})
        );
        assert_eq!(sprite_shade_channel(16, 0.15), 18);
        assert_eq!(sprite_shade_channel(255, 0.15), 255);
        assert_eq!(sprite_shade_channel(15, -0.2), 12);
        assert_eq!(sprite_shade_channel(-20, 0.0), 0);
    }

    #[test]
    fn simulates_game_particles_in_rust_with_legacy_random_samples() {
        let particles = game_fx_burst(&json!({
            "x":10,"y":20,"n":2,"sp":40,"up":30,
            "colors":["red","blue"],
            "random":[0.0,0.25,0.5,0.2,0.75,1.0,0.0,0.9]
        }));
        assert_eq!(
            particles,
            json!([
                {"x":10.0,"y":20.0,"vx":-40.0,"vy":-15.5,"l":0.8,"c":"red","s":2},
                {"x":10.0,"y":20.0,"vx":20.0,"vy":-38.0,"l":0.5,"c":"blue","s":1}
            ])
        );

        assert_eq!(
            game_fx_step(&json!({"dt":0.1,"particles":particles})),
            json!([
                {"x":6.0,"y":18.45,"vx":-40.0,"vy":-2.5,"l":0.7000000000000001,"c":"red","s":2},
                {"x":12.0,"y":16.2,"vx":20.0,"vy":-25.0,"l":0.4,"c":"blue","s":1}
            ])
        );
        assert_eq!(
            game_fx_step(
                &json!({"dt":0.5,"particles":[{"x":0,"y":0,"vx":0,"vy":0,"l":0.5,"c":"x","s":1}]})
            ),
            json!([])
        );
    }

    #[test]
    fn generates_voxel_person_geometry_and_shading_in_rust() {
        let commands = person_sprite(&json!({
            "x":10,"y":30,"t":0,
            "hair":[100,90,80],"coat":[200,100,50],"skin":[240,190,150],
            "ambient":[1,1,1]
        }));
        assert_eq!(commands.as_array().unwrap().len(), 14);
        assert_eq!(
            commands[0],
            json!({
                "color":"rgba(0,0,0,.25)","rects":[[5.0,29.0,10,2]]
            })
        );
        assert_eq!(commands[1]["color"], "rgb(46,33,25)");
        assert_eq!(commands[1]["rects"][0], json!([7.0, 25.0, 1, 5]));
        assert_eq!(
            commands[13],
            json!({
                "color":"#222","rects":[[8.0,14.0,1,1],[11.0,14.0,1,1]]
            })
        );
        let default_skin = person_sprite(&json!({
            "x":10,"y":30,"t":0,
            "hair":[100,90,80],"coat":[200,100,50],"ambient":[1,1,1]
        }));
        assert_eq!(default_skin[12]["color"], "rgb(242,198,160)");

        let animated = person_sprite(&json!({
            "x":10,"y":30,"t":std::f64::consts::FRAC_PI_6,
            "hair":[100,90,80],"coat":[200,100,50],"skin":[240,190,150],
            "ambient":[1,1,1]
        }));
        assert_eq!(animated[1]["rects"][0][1], 23.0);
        assert_eq!(animated[13]["rects"][0][1], 12.0);
    }

    #[test]
    fn generates_the_game_sky_gradient_with_legacy_channel_truncation() {
        assert_eq!(
            sky_gradient(&json!({"start":"#000000","end":"#ffffff","steps":4})),
            json!([
                "rgb(0,0,0)",
                "rgb(63,63,63)",
                "rgb(127,127,127)",
                "rgb(191,191,191)"
            ])
        );
        assert_eq!(
            sky_gradient(&json!({"start":"#F2A65A","end":"#FFE6B0","steps":3})),
            json!(["rgb(242,166,90)", "rgb(246,187,118)", "rgb(250,208,147)"])
        );
        assert_eq!(
            sky_gradient(&json!({"start":"red","end":"#ffffff","steps":1})),
            json!({"error":"El color inicial del cielo debe ser #RRGGBB."})
        );
    }

    #[test]
    fn keeps_the_country_catalog_and_flag_lookup_contract() {
        let countries = country_catalog();
        assert_eq!(countries.as_array().unwrap().len(), 26);
        assert_eq!(
            countries[0],
            json!({"code":"MX","name":"México","g":"es","w":22})
        );
        assert_eq!(
            country_lookup(&json!("BR")),
            json!({"code":"BR","name":"Brasil","g":"pt","w":8})
        );
        assert_eq!(country_lookup(&json!("unknown")), countries[0]);
        assert_eq!(country_flag(&json!("MX")), "🇲🇽");
        assert_eq!(country_flag(&json!("GB")), "🇬🇧");
    }

    #[test]
    fn keeps_league_and_monthly_challenge_catalogs_stable() {
        let leagues = league_catalog();
        assert_eq!(leagues.as_array().unwrap().len(), 17);
        assert_eq!(leagues[0]["min"], 0);
        assert_eq!(leagues[0]["pal"]["e"], "#ffffff");
        assert_eq!(leagues[16]["name"], "Antimateria");

        let challenges = monthly_challenges_catalog();
        assert_eq!(challenges["months"].as_array().unwrap().len(), 12);
        assert_eq!(challenges["months"][0], "enero");
        assert_eq!(challenges["art"][11], json!(["#c0392b", "🎄"]));
    }

    #[test]
    fn computes_league_standings_and_result_copy_in_rust() {
        let current = league_standing(&json!({"level":4}));
        assert_eq!(current["lv"], 4);
        assert_eq!(current["i"], 1);
        assert_eq!(current["league"]["name"], "Plástico");
        assert_eq!(current["div"], "II");

        let xp = league_standing(&json!({"xp":200}));
        assert_eq!(xp["lv"], 5);
        assert_eq!(xp["league"]["name"], "Plástico");
        assert_eq!(xp["div"], "I");
        assert_eq!(league_standing(&json!({"xp":25_000}))["next"], Value::Null);

        assert_eq!(
            league_result_presentation(&json!({
                "kind":"down","to":10,"rank":18,"missed":true
            })),
            json!({
                "title":"Descendiste","text":"Quedaste en el puesto 18 y pasaste ciclos sin estudiar. Ahora estás en Cuero II. ¡Recupérala este ciclo!",
                "up":false,"down":true,"leagueIndex":3
            })
        );
        assert_eq!(
            league_result_presentation(&json!({"kind":"up","to":1,"rank":2}))["text"],
            "Quedaste en el puesto 2. Ahora estás en Papel II."
        );
    }

    #[test]
    fn computes_utc_league_cycle_timing_and_level_limits_in_rust() {
        let start = league_cycle(&json!({"now":0,"level":-3}));
        assert_eq!(start["days"], 5.0);
        assert_eq!(start["id"], 0.0);
        assert_eq!(start["end"], 432_000_000.0);
        assert_eq!(start["fraction"], 0.0);
        assert_eq!(start["timeLeft"], "5 d 0 h");
        assert_eq!(start["level"], 0.0);

        let middle = league_cycle(&json!({"now":216_000_000,"level":1.8}));
        assert_eq!(middle["fraction"], 0.5);
        assert_eq!(middle["timeLeft"], "2 d 12 h");
        assert_eq!(middle["level"], 1.0);

        let ending = league_cycle(&json!({"now":431_940_000,"level":1000}));
        assert_eq!(ending["id"], 0.0);
        assert_eq!(ending["timeLeft"], "1 min");
        assert_eq!(ending["level"].as_f64(), ending["maxLevel"].as_f64());

        let next = league_cycle(&json!({"now":432_000_000,"level":0}));
        assert_eq!(next["id"], 1.0);
        assert_eq!(next["fraction"], 0.0);
    }

    #[test]
    fn keeps_shop_items_and_reward_precedence_stable() {
        let shop = shop_catalog();
        assert_eq!(shop["items"].as_array().unwrap().len(), 22);
        assert_eq!(shop["sell"].as_array().unwrap().len(), 16);
        assert_eq!(shop_item(&json!({"id":"p_halo"}))["pass"], true);
        assert_eq!(shop_item(&json!({"id":"missing"})), Value::Null);
        assert_eq!(
            shop_reward(&json!({"level":5,"premium":true})),
            json!({"t":"skin","id":"p_halo"})
        );
        assert_eq!(
            shop_reward(&json!({"level":6,"premium":true})),
            json!({"t":"gem","n":40})
        );
        assert_eq!(
            shop_reward(&json!({"level":7,"premium":true})),
            json!({"t":"prot"})
        );
        assert_eq!(
            shop_reward(&json!({"level":4,"premium":false})),
            json!({"t":"hp"})
        );
        assert_eq!(
            shop_reward(&json!({"level":10,"premium":false})),
            json!({"t":"prot"})
        );
    }

    #[test]
    fn awards_world_secrets_only_once_and_counts_saved_discoveries() {
        assert_eq!(secret_gem_reward(), 5);
        assert_eq!(
            secret_discovery(&json!({
                "landmark":{"kind":"egg","talk":{"n":"La respuesta"}},
                "eggs":{"otra":123}
            })),
            json!({"eligible":true,"found":false,"count":1,"gems":5})
        );
        assert_eq!(
            secret_discovery(&json!({
                "landmark":{"kind":"egg","talk":{"n":"La respuesta"}},
                "eggs":{"La respuesta":123}
            })),
            json!({"eligible":false,"found":true,"count":1,"gems":5})
        );
        assert_eq!(
            secret_discovery(&json!({
                "landmark":{"kind":"tree","talk":{"n":"No secreto"}}
            }))["eligible"],
            false
        );
    }

    #[test]
    fn builds_socratic_tutor_prompt_and_maps_errors() {
        let prompt = tutor_prompt(&json!({
            "language":"Español",
            "exercise":{"q":"¿Cuánto es 2 + 2?","o":["3","4"]},
            "tries":2
        }));
        let prompt = prompt.as_str().unwrap();
        assert!(prompt.contains("Responde en Español, máximo 4 frases"));
        assert!(prompt.contains("nunca reveles la opción correcta"));
        assert!(prompt.contains("Ejercicio: ¿Cuánto es 2 + 2? Opciones: 3 | 4"));
        assert!(prompt.ends_with("Intentos fallidos de esta pregunta: 2"));

        assert_eq!(
            tutor_error_message(&json!({"code":"timeout"})),
            "El modelo tardó demasiado en responder. Inténtalo de nuevo."
        );
        assert_eq!(
            tutor_error_message(&json!({"code":""})),
            "No pude responder ahora (error). Revisa la terminal del proxy del tutor."
        );
    }

    #[test]
    fn normalizes_learning_events_and_caps_the_local_history() {
        let event = build_learning_event(&json!({
            "kind":"answer",
            "eventId":"event-1",
            "at":123,
            "courseId":"c".repeat(181),
            "lessonId":"lesson",
            "unitNumber":"0",
            "sectionNumber":"2",
            "sessionId":"session",
            "exerciseId":"exercise",
            "correct":false,
            "attemptNo":"0",
            "responseMs":700_000,
            "mode":"unknown",
            "type":"mc",
            "answerText":"must not persist"
        }));
        assert_eq!(event["courseId"].as_str().unwrap().len(), 180);
        assert_eq!(event["unitNumber"], Value::Null);
        assert_eq!(event["sectionNumber"], 2.0);
        assert_eq!(event["attemptNo"], 1.0);
        assert_eq!(event["responseMs"], 600_000.0);
        assert_eq!(event["mode"], "lesson");
        assert!(event.get("answerText").is_none());
        let hint = build_learning_event(&json!({
            "kind":"hint","eventId":"hint-1","at":124,
            "courseId":"math","lessonId":"lesson","sessionId":"session"
        }));
        assert_eq!(hint["kind"], "hint");
        assert!(hint.get("unitNumber").is_none());
        let completion = build_learning_event(&json!({
            "kind":"lesson_completed","eventId":"complete-1","at":125,
            "courseId":"math","lessonId":"lesson","questionCount":-2,
            "firstTryCorrect":"3","accuracy":120,"durationMs":-5,"mode":"practice"
        }));
        assert_eq!(completion["questionCount"], 0.0);
        assert_eq!(completion["firstTryCorrect"], 3.0);
        assert_eq!(completion["accuracy"], 100.0);
        assert_eq!(completion["durationMs"], 0.0);
        assert_eq!(completion["mode"], "practice");
        assert_eq!(
            build_learning_event(&json!({"kind":"hint","courseId":"c"})),
            Value::Null
        );

        let events = (0..5_001).map(|id| json!(id)).collect::<Vec<_>>();
        let trimmed = trim_learning_history(&json!({"events":events}));
        assert_eq!(trimmed.as_array().unwrap().len(), 5_000);
        assert_eq!(trimmed[0], 1);
        assert_eq!(trimmed[4_999], 5_000);
    }

    #[test]
    fn filters_weak_and_due_topics_with_legacy_thresholds_and_limits() {
        let topics = json!([
            {"id":"weak","priority":0.36,"evidence":3},
            {"id":"strong","priority":0.35,"evidence":3,"due":true},
            {"id":"not-due","priority":0.2,"evidence":3,"due":false},
            {"id":"little-evidence","priority":0.9,"evidence":2}
        ]);
        assert_eq!(
            weak_topics(&json!({"topics":topics,"limit":1})),
            json!([{"id":"weak","priority":0.36,"evidence":3}])
        );
        assert_eq!(weak_topics(&json!({"topics":topics,"limit":-1})), json!([]));
        assert_eq!(
            due_topics(&json!({"topics":topics})),
            json!([{"id":"strong","priority":0.35,"evidence":3,"due":true}])
        );
    }

    #[test]
    fn matches_the_javascript_answer_normalizer() {
        assert_eq!(normalize_answer(" 3 · X² + 1.0 "), "3x^2+10");
        assert_eq!(normalize_answer("A\tB\nX³+Y⁴"), "abx^3+y^4");
        assert_eq!(normalize_answer("\u{0085}A\u{0085}"), "\u{0085}a\u{0085}");
    }

    #[test]
    fn moves_profile_defaults_avatar_markup_and_save_normalization_to_rust() {
        assert_eq!(
            profile_defaults(&json!({"name":"Ana","custom":true})),
            json!({
                "name":"Ana","user":"jugador","country":"MX","bg":"#1cb0f6",
                "skin":"#fcd5b0","hair":"#3a2a20","style":0,"glass":1,
                "shirt":"#f2c63c","acc":0,"aura":"","custom":true
            })
        );
        assert_eq!(
            profile_avatar_payload(&json!({"bg":"blue","acc":0,"aura":""})),
            json!({"bg":"blue","acc":0,"aura":""})
        );
        let avatar = profile_avatar(&json!({
            "id":"au1","size":26,"name":"<Ana>","hair":"#111",
            "skin":"#222","shirt":"#333","style":2,"glass":2,"acc":5,"aura":"#abc"
        }));
        let avatar = avatar.as_str().unwrap();
        assert!(avatar.contains("width=\"26\" height=\"26\""));
        assert!(avatar.contains("aria-label=\"Avatar de &lt;Ana&gt;\""));
        assert!(avatar.contains("id=\"au1\""));
        assert!(avatar.contains("fill=\"#111\""));
        assert!(avatar.contains("stroke=\"#ffe27a\""));
        assert!(!avatar.contains("fill=\"#222\"><script"));

        let saved = normalize_profile_save(&json!({
            "draft":{
                "name":"  Ana 🐈 sobrante  ","user":"A-na !1_","country":"MX",
                "bg":"blue","skin":"skin","hair":"hair","shirt":"shirt",
                "style":1,"glass":2,"acc":0,"aura":""
            },
            "currentUsername":"ana1_"
        }));
        assert_eq!(saved["profile"]["name"], "Ana 🐈 sobrante");
        assert_eq!(saved["profile"]["user"], "ana1_");
        assert_eq!(saved["body"]["displayName"], "Ana 🐈 sobrante");
        assert!(saved["body"].get("username").is_none());
        assert_eq!(saved["body"]["avatar"]["acc"], 0);

        let renamed = normalize_profile_save(&json!({
            "draft":{"name":"   ","user":"New User","country":"CL"},
            "currentUsername":"old"
        }));
        assert_eq!(renamed["profile"]["name"], "Jugador");
        assert_eq!(renamed["profile"]["user"], "newuser");
        assert_eq!(renamed["body"]["username"], "newuser");
    }

    #[test]
    fn initializes_local_state_defaults_and_overlays_saved_fields() {
        let migrated = initialize_local_state(&json!({
            "serialized":r#"{"xp":42,"c":{"les":3},"learning":{"version":3},"custom":true}"#,
            "now":1234
        }));
        assert_eq!(migrated["state"]["xp"], 42);
        assert_eq!(migrated["state"]["c"]["les"], 3);
        assert_eq!(migrated["state"]["learning"]["version"], 3);
        assert_eq!(migrated["state"]["learning"]["events"], Value::Null);
        assert_eq!(migrated["state"]["custom"], true);
        assert_eq!(migrated["state"]["since"], 1234);
        assert_eq!(migrated["invalidSerialized"], false);

        let existing_since = initialize_local_state(&json!({
            "serialized":r#"{"since":9876}"#,
            "now":1234
        }));
        assert_eq!(existing_since["state"]["since"], 9876);

        let invalid = initialize_local_state(&json!({"serialized":"{","now":1234}));
        assert_eq!(invalid["state"]["xp"], 0);
        assert_eq!(invalid["state"]["since"], 1234);
        assert_eq!(invalid["invalidSerialized"], true);
    }

    #[test]
    fn syncs_daily_quest_completion_monthly_medal_and_claims_idempotently() {
        let quests = json!([
            {"slot":0,"done":true},
            {"slot":1,"done":true},
            {"slot":2,"done":true}
        ]);
        let synced = sync_daily_quests(&json!({
            "state":{
                "dq":{"done":{},"got":{}},
                "c":{"dq":0,"dqd":0,"mon":0,"gem":8},
                "mc":{"n":0,"goal":3,"done":0},
                "g":8
            },
            "quests":quests,
            "monthGems":60
        }));
        assert_eq!(synced["news"], 3);
        assert_eq!(synced["medal"], true);
        assert_eq!(synced["dq"]["all"], 1);
        assert_eq!(synced["c"]["dq"], json!(3.0));
        assert_eq!(synced["c"]["dqd"], json!(1.0));
        assert_eq!(synced["c"]["mon"], json!(1.0));
        assert_eq!(synced["c"]["gem"], json!(68.0));
        assert_eq!(synced["g"], json!(68.0));
        assert_eq!(synced["mc"]["n"], json!(3.0));

        let repeated = sync_daily_quests(&json!({
            "state":{
                "dq":synced["dq"],
                "c":synced["c"],
                "mc":synced["mc"],
                "g":synced["g"]
            },
            "quests":quests,
            "monthGems":60
        }));
        assert_eq!(repeated["news"], 0);
        assert_eq!(repeated["medal"], false);
        assert_eq!(repeated["changed"], false);

        let claim_input = json!({
            "state":{"dq":{"done":{"2":1},"got":{}},"c":{"chest":1,"gem":8},"g":20},
            "quests":[{"slot":2,"done":true,"gems":40}],
            "slot":2
        });
        let claimed = claim_daily_quest(&claim_input);
        assert_eq!(claimed["claimed"], true);
        assert_eq!(claimed["gems"], 40);
        assert_eq!(claimed["c"]["chest"], json!(2.0));
        assert_eq!(claimed["c"]["gem"], json!(48.0));
        assert_eq!(claimed["g"], json!(60.0));
        let duplicate = claim_daily_quest(&json!({
            "state":{"dq":claimed["dq"],"c":claimed["c"],"g":claimed["g"]},
            "quests":[{"slot":2,"done":true,"gems":40}],
            "slot":2
        }));
        assert_eq!(duplicate["claimed"], false);
    }

    #[test]
    fn applies_xp_and_gem_rewards_to_local_state() {
        let xp = gain_xp(&json!({
            "state":{"xp":10,"wk":4,"xt":2,"xh":{"2026-01-01":5}},
            "amount":3.5,
            "day":"2026-01-01"
        }));
        assert_eq!(xp["xp"], json!(13.5));
        assert_eq!(xp["wk"], json!(7.5));
        assert_eq!(xp["xt"], json!(5.5));
        assert_eq!(xp["xh"]["2026-01-01"], json!(8.5));

        let gems = gain_gems(&json!({
            "state":{"g":100,"c":{"gem":12}},
            "amount":5
        }));
        assert_eq!(gems["g"], json!(105.0));
        assert_eq!(gems["gem"], json!(17.0));
    }

    #[test]
    fn keeps_or_resets_the_monthly_battle_pass() {
        let current = ensure_battle_pass(&json!({
            "pass":{"m":"2026-12","base":10,"prem":1,"got":{"g1":1}},
            "month":"2026-12",
            "xp":50
        }));
        assert_eq!(current["reset"], false);
        assert_eq!(current["pass"]["base"], 10);
        assert_eq!(current["pass"]["got"]["g1"], 1);

        let next = ensure_battle_pass(&json!({
            "pass":{"m":"2026-12","base":10,"prem":1,"got":{"g1":1}},
            "month":"2027-01",
            "xp":50
        }));
        assert_eq!(next["reset"], true);
        assert_eq!(next["pass"]["m"], "2027-01");
        assert_eq!(next["pass"]["base"], 50);
        assert_eq!(next["pass"]["prem"], 0);
        assert_eq!(next["pass"]["got"], json!({}));
    }

    #[test]
    fn normalizes_and_matches_code_output_like_javascript() {
        assert_eq!(
            normalize_code_output(&json!(" \u{feff}Hola  \r\nmundo\t\n")),
            "Hola\nmundo"
        );
        assert_eq!(normalize_code_output(&json!(null)), "");
        assert!(matches_code_output(&json!(" 42 \r\n"), &json!("42")));
        assert!(matches_code_output(
            &json!("Ingresa un número: 42\n"),
            &json!("42")
        ));
        assert!(matches_code_output(&json!("¿Cuánto? 42"), &json!("42")));
        assert!(!matches_code_output(
            &json!("El resultado es 42"),
            &json!("42")
        ));
        assert!(!matches_code_output(&json!("prompt: "), &json!("")));
    }

    #[test]
    fn aggregates_achievement_metrics_like_the_client() {
        let stats = achievement_stats(&json!({
            "state":{
                "eggs":{"a":true,"b":true},
                "c":{"les":4,"gem":12,"sec":3599,"dawn":0},
                "xp":900,
                "bs":8,
                "s":5,
                "wr":{"week-a":0,"week-b":2,"week-c":4,"week-d":5},
                "ach":{"one":1,"two":2}
            },
            "leagueIndex":3
        }));
        assert_eq!(stats["egg"], 2);
        assert_eq!(stats["les"], 4);
        assert_eq!(stats["xp"], 900);
        assert_eq!(stats["bs"], 8.0);
        assert_eq!(stats["top5"], 3);
        assert_eq!(stats["top3"], 2);
        assert_eq!(stats["top1"], 1);
        assert_eq!(stats["gem"], 12);
        assert_eq!(stats["min"], 59.0);
        assert_eq!(stats["dawn"], 0);
        assert_eq!(stats["ach"], 2);
        assert_eq!(stats["lg"], 3);
    }

    #[test]
    fn filters_and_orders_achievements_like_the_client() {
        let ids = |achievements: Value| {
            json!(achievements
                .as_array()
                .unwrap()
                .iter()
                .map(|achievement| achievement["id"].clone())
                .collect::<Vec<_>>())
        };
        let mut input = json!({
            "catalog":[
                {"id":"alpha","cat":"lessons","d":2,"key":"les","n":10,"name":"Árbol","desc":"Completa lecciones"},
                {"id":"beta","cat":"xp","d":0,"key":"xp","n":20,"name":"Rayo","desc":"Gana experiencia"},
                {"id":"secret","cat":"secret","d":5,"secret":true,"key":"xp","n":1,"name":"Manzana","desc":"Secreto"},
                {"id":"recent_old","cat":"xp","d":1,"key":"xp","n":20,"name":"Antiguo","desc":"Desbloqueo"},
                {"id":"recent_new","cat":"xp","d":3,"key":"xp","n":20,"name":"Nuevo","desc":"Desbloqueo"}
            ],
            "unlocked":{"recent_old":1000,"recent_new":2000},
            "stats":{"les":8,"xp":12},
            "filters":{"cat":"all","diff":-1,"status":"all","sort":"diff","q":""}
        });

        assert_eq!(
            ids(filter_achievements(&input)),
            json!(["beta", "recent_old", "alpha", "recent_new", "secret"])
        );
        input["filters"]["q"] = json!("ARBOL");
        assert_eq!(ids(filter_achievements(&input)), json!(["alpha"]));
        input["filters"]["q"] = json!("manzana");
        assert_eq!(ids(filter_achievements(&input)), json!([]));

        input["unlocked"]["secret"] = json!(3000);
        assert_eq!(ids(filter_achievements(&input)), json!(["secret"]));
        input["filters"]["q"] = json!("");
        input["filters"]["sort"] = json!("recent");
        assert_eq!(
            ids(filter_achievements(&input)),
            json!(["secret", "recent_new", "recent_old"])
        );

        input["filters"]["sort"] = json!("close");
        assert_eq!(ids(filter_achievements(&input)), json!(["alpha", "beta"]));
        input["filters"]["cat"] = json!("xp");
        input["filters"]["status"] = json!("off");
        input["filters"]["sort"] = json!("cat");
        assert_eq!(ids(filter_achievements(&input)), json!(["beta"]));
    }

    #[test]
    fn evaluates_achievement_rules_against_state_and_local_event_context() {
        let input = json!({
            "rule": {
                "all": [
                    {"path":"c.t_mc","gte":1},
                    {"path":"seen.practice","truthy":true}
                ]
            },
            "state":{"c":{"t_mc":1},"seen":{"practice":1}},
            "achievementCount":12
        });
        assert_eq!(achievement_condition(&input), json!(true));

        let dated = json!({
            "rule":{"event":"lesson","month":3,"day":14,"hour":0,"minuteLt":10},
            "context":{"ev":"lesson","month":3,"day":14,"hour":0,"minute":9}
        });
        assert_eq!(achievement_condition(&dated), json!(true));
        let wrong_local_date = json!({
            "rule":{"event":"lesson","month":3,"day":14},
            "context":{"ev":"lesson","month":3,"day":15}
        });
        assert_eq!(achievement_condition(&wrong_local_date), json!(false));
        let all_but_one = json!({
            "rule":{"path":"ach","keysGte":"allButOne"},
            "state":{"ach":{"a":1,"b":1}},
            "achievementCount":3
        });
        assert_eq!(achievement_condition(&all_but_one), json!(true));
    }

    #[test]
    fn unlocks_achievements_and_rechecks_after_gem_rewards() {
        let output = evaluate_achievements(&json!({
            "state":{"xp":10,"g":0,"ach":{},"c":{"gem":5},"eggs":{},"wr":{},"dc":{}},
            "achievements":[
                {"id":"xp-10","key":"xp","n":10,"d":0},
                {"id":"gem-10","key":"gem","n":10,"d":0},
                {"id":"xp-20","key":"xp","n":20,"d":0}
            ],
            "gems":[5,10,20,40,75,150],
            "context":{},
            "achievementCount":3,
            "leagueIndex":0,
            "now":1234
        }));
        assert_eq!(output["fresh"], json!(["xp-10", "gem-10"]));
        assert_eq!(output["ach"]["xp-10"], 1234);
        assert_eq!(output["ach"]["gem-10"], 1234);
        assert_eq!(output["g"], 10.0);
        assert_eq!(output["gem"], 15.0);
    }

    #[test]
    fn tracks_activity_days_and_best_weekly_ranking_in_rust() {
        let key_names: Vec<String> = (0..61)
            .map(|index| format!("2026-11-{index:02}"))
            .collect();
        let keys: Vec<Value> = key_names.iter().map(|key| json!(key)).collect();
        let mut activity = serde_json::Map::new();
        for key in &key_names {
            activity.insert(key.clone(), json!(1));
        }
        let first = track_progress(&json!({
            "action":"lesson_activity",
            "today":"2027-01-01",
            "activityKeys":keys,
            "weekId":"2027-0",
            "rank":4,
            "state":{"act":activity,"wr":{"2027-0":6}}
        }));
        assert_eq!(first["state"]["act"].as_object().unwrap().len(),61);
        assert!(first["state"]["act"].get("2026-11-00").is_none());
        assert_eq!(first["state"]["act"]["2027-01-01"],1);
        assert_eq!(first["state"]["wr"]["2027-0"],4.0);

        let keys_after_first: Vec<Value> = key_names.iter().skip(1)
            .map(|key| json!(key))
            .chain(std::iter::once(json!("2027-01-01")))
            .collect();
        let second = track_progress(&json!({
            "action":"lesson_activity",
            "today":"2027-01-01",
            "activityKeys":keys_after_first,
            "weekId":"2027-0",
            "rank":2,
            "state":first["state"]
        }));
        assert_eq!(second["state"]["act"].as_object().unwrap().len(),60);
        assert!(second["state"]["act"].get("2026-11-01").is_none());
        assert_eq!(second["state"]["wr"]["2027-0"],2.0);

        let keys_after_second: Vec<Value> = key_names.iter().skip(2)
            .map(|key| json!(key))
            .chain(std::iter::once(json!("2027-01-01")))
            .collect();
        let next_week = track_progress(&json!({
            "action":"lesson_activity",
            "today":"2027-01-02",
            "activityKeys":keys_after_second,
            "weekId":"2027-1",
            "rank":5,
            "state":second["state"]
        }));
        assert_eq!(next_week["state"]["act"].as_object().unwrap().len(),60);
        assert!(next_week["state"]["act"].get("2026-11-02").is_none());
        assert_eq!(next_week["state"]["act"]["2027-01-02"],1);
        assert_eq!(next_week["state"]["wr"]["2027-1"],5.0);
    }

    #[test]
    fn records_lesson_calendar_streak_and_peak_counters_in_rust() {
        let first = track_progress(&json!({
            "action":"lesson_calendar",
            "newDay":true,
            "gapDays":31,
            "today":"Thu Jan 01 2027",
            "weekend":false,
            "weekId":"2027-0",
            "monthKey":"2027-01",
            "xt":120,
            "wk":45,
            "dailyLessons":4,
            "state":{"s":2,"bs":3,"cw":"old-week","cm":"2026-12","c":{}}
        }));
        assert_eq!(first["state"]["s"], 3.0);
        assert_eq!(first["state"]["bs"], 3.0);
        assert_eq!(first["state"]["last"], "Thu Jan 01 2027");
        assert_eq!(first["state"]["c"]["back7"], 1.0);
        assert_eq!(first["state"]["c"]["back30"], 1.0);
        assert_eq!(first["state"]["c"]["days"], 1.0);
        assert_eq!(first["state"]["c"]["wkc"], 1.0);
        assert_eq!(first["state"]["c"]["mo"], 1.0);
        assert_eq!(first["state"]["c"]["bd"], 120.0);
        assert_eq!(first["state"]["c"]["bw"], 45.0);
        assert_eq!(first["state"]["c"]["bl"], 4.0);

        let same_period = track_progress(&json!({
            "action":"lesson_calendar",
            "newDay":false,
            "today":"Fri Jan 02 2027",
            "weekend":true,
            "weekId":"2027-0",
            "monthKey":"2027-01",
            "xt":90,
            "wk":40,
            "dailyLessons":2,
            "state":first["state"]
        }));
        assert_eq!(same_period["state"]["s"], 3.0);
        assert_eq!(same_period["state"]["last"], "Thu Jan 01 2027");
        assert_eq!(same_period["state"]["c"]["days"], 1.0);
        assert_eq!(same_period["state"]["c"]["wknd"], Value::Null);
        assert_eq!(same_period["state"]["c"]["wkc"], 1.0);
        assert_eq!(same_period["state"]["c"]["mo"], 1.0);
        assert_eq!(same_period["state"]["c"]["bd"], 120.0);
        assert_eq!(same_period["state"]["c"]["bw"], 45.0);
        assert_eq!(same_period["state"]["c"]["bl"], 4.0);

        let next_period = track_progress(&json!({
            "action":"lesson_calendar",
            "newDay":true,
            "gapDays":1,
            "today":"Mon Feb 01 2027",
            "weekend":true,
            "weekId":"2027-1",
            "monthKey":"2027-02",
            "xt":130,
            "wk":50,
            "dailyLessons":5,
            "state":same_period["state"]
        }));
        assert_eq!(next_period["state"]["s"], 4.0);
        assert_eq!(next_period["state"]["bs"], 4.0);
        assert_eq!(next_period["state"]["c"]["days"], 2.0);
        assert_eq!(next_period["state"]["c"]["wknd"], 1.0);
        assert_eq!(next_period["state"]["c"]["wkc"], 2.0);
        assert_eq!(next_period["state"]["c"]["mo"], 2.0);
        assert_eq!(next_period["state"]["c"]["bd"], 130.0);
        assert_eq!(next_period["state"]["c"]["bw"], 50.0);
        assert_eq!(next_period["state"]["c"]["bl"], 5.0);
    }

    #[test]
    fn records_lesson_counters_and_gamification_in_rust() {
        let lesson = track_progress(&json!({
            "action":"lesson_counters",
            "practice":true,
            "hpBefore":0,
            "perfect":true,
            "ms":12000,
            "flash":true,
            "hp":1,
            "muted":true,
            "bonus":3,
            "hour":5,
            "state":{"c":{"ps":2},"dc":{}}
        }));
        assert_eq!(lesson["state"]["c"]["les"], 1.0);
        assert_eq!(lesson["state"]["dc"]["les"], 1.0);
        assert_eq!(lesson["state"]["c"]["prac"], 1.0);
        assert_eq!(lesson["state"]["dc"]["prac"], 1.0);
        assert_eq!(lesson["state"]["c"]["refill"], 1.0);
        assert_eq!(lesson["state"]["c"]["revive"], 1.0);
        assert_eq!(lesson["state"]["c"]["perf"], 1.0);
        assert_eq!(lesson["state"]["dc"]["perf"], 1.0);
        assert_eq!(lesson["state"]["c"]["ps"], 3.0);
        assert_eq!(lesson["state"]["c"]["bps"], 3.0);
        assert_eq!(lesson["state"]["c"]["sprint"], 1.0);
        assert_eq!(lesson["state"]["c"]["flash"], 1.0);
        assert_eq!(lesson["state"]["c"]["muted"], 1.0);
        assert_eq!(lesson["state"]["c"]["bonus"], 3.0);
        assert_eq!(lesson["state"]["dc"]["bonus"], 3.0);
        assert_eq!(lesson["state"]["c"]["dawn"], 1.0);

        let later = track_progress(&json!({
            "action":"lesson_counters",
            "practice":false,
            "perfect":false,
            "hp":1,
            "hour":23,
            "state":lesson["state"]
        }));
        assert_eq!(later["state"]["c"]["path"], 1.0);
        assert_eq!(later["state"]["c"]["ps"], 0);
        assert_eq!(later["state"]["c"]["thread"], 1.0);
        assert_eq!(later["state"]["c"]["night"], 1.0);
        assert_eq!(later["state"]["c"]["bps"], 3.0);
    }

    #[test]
    fn updates_answer_and_general_progress_counters_in_rust() {
        let first = track_progress(&json!({
            "action":"right","type":"mc","tries":0,"ms":1000,
            "state":{"c":{},"dc":{},"cmb":2}
        }));
        assert_eq!(first["result"], json!({"bonus":3.0,"combo":3.0}));
        assert_eq!(first["state"]["c"]["ok"], 1.0);
        assert_eq!(first["state"]["dc"]["ft"], 1.0);
        assert_eq!(first["state"]["c"]["blink"], 1.0);
        assert_eq!(first["state"]["dc"]["mxc"], 3.0);

        let retried = track_progress(&json!({
            "action":"right","type":"type","tries":3,"ms":1000,
            "state":first["state"]
        }));
        assert_eq!(retried["state"]["c"]["retry"], 1.0);
        assert_eq!(retried["state"]["c"]["stub"], 1.0);
        assert_eq!(retried["state"]["dc"]["fast"], 1.0);

        let wrong = track_progress(&json!({
            "action":"wrong","hp":0,"state":retried["state"]
        }));
        assert_eq!(wrong["state"]["c"]["bad"], 1.0);
        assert_eq!(wrong["state"]["c"]["zero"], 1.0);
        assert_eq!(wrong["state"]["cmb"], 0);

        let asked = track_progress(&json!({"action":"ask","state":wrong["state"]}));
        assert_eq!(asked["state"]["c"]["ai"], 1.0);
        assert_eq!(asked["state"]["dc"]["ai"], 1.0);
        assert_eq!(asked["state"]["la"], 1.0);

        let viewed = track_progress(&json!({"action":"view","view":"practice","state":{}}));
        assert_eq!(viewed["state"]["seen"]["practice"], 1);
        assert_eq!(viewed["changed"], true);
        let repeated_view =
            track_progress(&json!({"action":"view","view":"practice","state":viewed["state"]}));
        assert_eq!(repeated_view["changed"], false);
    }

    #[test]
    fn converts_and_reviews_theory_cards() {
        assert_eq!(
            theory_card(&json!({
                "t":"mc","q":" ¿Cuánto es 2+2? ","o":["3","4"],"a":1,"why":" Suma. "
            })),
            json!({"front":"¿Cuánto es 2+2?","answer":"4","why":"Suma."})
        );
        assert_eq!(
            theory_card(&json!({"t":"order","q":"Pasos","s":["uno",null,"tres"],"why":"Explica."})),
            json!({"front":"Pasos","answer":"uno →  → tres","why":"Explica."})
        );
        assert_eq!(
            theory_card(&json!({"t":"slide","q":"x","why":"y"})),
            Value::Null
        );

        let now = 1_000_000.0;
        let fresh = fresh_theory_card();
        let first = review_theory_card(&json!({"card":fresh,"grade":3,"now":now}));
        assert_eq!(first["ivl"], 1.0);
        let second = review_theory_card(&json!({"card":first,"grade":3,"now":now}));
        assert_eq!(second["ivl"], 3.0);
        let lapse = review_theory_card(&json!({"card":second,"grade":1,"now":now}));
        assert_eq!(lapse["n"], 0.0);
        assert_eq!(lapse["lapses"], 1.0);
        assert_eq!(lapse["due"], now + 10.0 * 60_000.0);
    }

    #[test]
    fn schedules_due_theory_before_a_limited_number_of_new_cards() {
        let now = 10.0 * 86_400_000.0;
        let input = json!({
            "course":{"id":"math","units":[{"id":"unit","nodes":[{"lessons":["a","b"]}]}]},
            "bank":{
                "a":[{"t":"type","q":"Question A","a":["Answer A"],"why":"Why A"}],
                "b":[{"t":"type","q":"Question B","a":["Answer B"],"why":"Why B"}]
            },
            "events":[],
            "completed":{"a":true,"b":true},
            "weak":{"a":0.1,"b":0.8},
            "cards":{"a:0":{"ef":2.3,"n":1,"ivl":3,"due":now-2.0*86_400_000.0,"lapses":0,"last":now-5.0*86_400_000.0}},
            "now":now,
            "size":3,
            "maxNew":1
        });
        let session = build_theory_session(&input);
        assert_eq!(session.as_array().unwrap().len(), 2);
        assert_eq!(session[0]["id"], "a:0");
        assert_eq!(session[1]["id"], "b:0");
        assert_eq!(count_theory(&input), json!({"due":1,"fresh":1,"total":2}));
    }

    #[test]
    fn selects_adaptive_exercises_without_repeating_questions_or_changing_language_kind() {
        let input = json!({
            "session":[
                {"t":"mc","q":"current","_lessonId":"a"},
                {"t":"type","q":"next","_lessonId":"a"}
            ],
            "exercises":[
                {"t":"mc","q":"current","challengeId":"challenge"},
                {"t":"mc","q":"choice"},
                {"t":"type","q":"written"},
                {"t":"code","q":"program"}
            ],
            "slot":0,
            "level":2,
            "randomSeed":0.0
        });
        assert_eq!(select_adaptive_exercise(&input), json!(2));

        let no_better_match = json!({
            "session":[{"t":"mc","q":"current"}],
            "exercises":[{"t":"type","q":"written"}],
            "slot":0,
            "level":1,
            "randomSeed":0.0
        });
        assert_eq!(select_adaptive_exercise(&no_better_match), Value::Null);
    }

    #[test]
    fn coach_facts_are_aggregated_and_local_plan_uses_only_the_sanitized_payload() {
        let facts = coach_facts(&json!({
            "topics":[{
                "title":"Límites","strength":0.45,"firstTryRate":0.62,"trend":-0.2,
                "fluency":0.4,"due":true,"weakness":"errors","evidence":8,
                "lessonIds":["private-lesson"],"responseText":"private-answer"
            }],
            "summary":{"retainedNow":0.9,"retainedIn7":0.75,"due":2},
            "theory":{"due":1,"fresh":3}
        }));
        assert_eq!(facts["retainedNowPct"], 90.0);
        assert_eq!(facts["retainedIn7DaysPct"], 75.0);
        assert_eq!(
            facts["topics"][0],
            json!({
                "topic":"Límites","strengthPct":45.0,"firstTryPct":62.0,"trend":"down",
                "slowerThanUsual":true,"needsReview":true,"issue":"errors","answers":8
            })
        );
        let encoded = facts.to_string();
        assert!(!encoded.contains("private-lesson"));
        assert!(!encoded.contains("private-answer"));
        let plan = local_study_plan(&json!({
            "topics":[
                {"topic":"Límites","issue":"errors","strengthPct":45},
                {"topic":"Derivadas","strengthPct":80}
            ],
            "theoryCardsDue":2,"theoryCardsNew":3,
            "retainedNowPct":90,"retainedIn7DaysPct":75
        }));
        assert_eq!(
            plan,
            json!(
                "• Empieza por «Límites»: fallas seguido al primer intento (dominas ~45 %).\n\
             • Después, «Derivadas» (~80 %).\n\
             • Repasa 2 tarjetas de teoría que ya tocan: son 3 minutos y fijan lo aprendido.\n\
             • Si hoy no repasas, tu retención bajaría de ~90 % a ~75 % en una semana."
            )
        );
    }

    #[test]
    fn rolls_local_daily_weekly_and_monthly_state_with_streak_protection() {
        let input = json!({
            "state":{
                "bs":4,"s":7,"dt":"yesterday","last":"last-study-day","prot":2,
                "wid":"old-week","mc":{"m":"2026-11","n":8,"goal":30,"done":true}
            },
            "today":"today","week":"new-week","month":"2026-12",
            "daysInMonth":31,"gapDays":4,"maxHp":5
        });
        let result = rollover_state(&input);
        assert_eq!(result["changed"], true);
        assert_eq!(result["dayChanged"], true);
        assert_eq!(result["patch"]["bs"], 7.0);
        assert_eq!(result["patch"]["s"], 0);
        assert_eq!(result["patch"].get("prot"), None);
        assert_eq!(result["patch"]["dt"], "today");
        assert_eq!(result["patch"]["hp"], 5);
        assert_eq!(result["patch"]["dc"], json!({}));
        assert_eq!(result["patch"]["dq"], json!({"done":{},"got":{}}));
        assert_eq!(result["patch"]["wid"], "new-week");
        assert_eq!(
            result["patch"]["mc"],
            json!({"m":"2026-12","n":0,"goal":31,"done":0})
        );
        assert_eq!(
            result["medals"]["2026-11"],
            json!({"n":8,"goal":30,"done":1})
        );

        let protected = rollover_state(&json!({
            "state":{"s":7,"dt":"yesterday","last":"last-study-day","prot":3,"wid":"w","mc":{"m":"2026-12"}},
            "today":"today","week":"w","month":"2026-12","daysInMonth":31,"gapDays":4,"maxHp":5
        }));
        assert_eq!(protected["patch"].get("s"), None);
        assert_eq!(protected["patch"]["prot"], 0.0);
        assert_eq!(protected["changed"], true);

        let unchanged = rollover_state(&json!({
            "state":{"s":7,"bs":5,"dt":"today","wid":"w","mc":{"m":"2026-12"}},
            "today":"today","week":"w","month":"2026-12","daysInMonth":31,"maxHp":5
        }));
        assert_eq!(unchanged["changed"], false);
        assert_eq!(unchanged["patch"]["bs"], 7.0);
    }

    #[test]
    fn migrates_and_prunes_local_xp_history() {
        let migrated = migrate_xp_history(&json!({
            "state":{
                "xt":12,
                "xh":{"2026-01-01":4,"2026-12-30":0,"2026-12-31":7}
            },
            "today":"2026-12-30",
            "cutoff":"2026-01-02"
        }));
        assert_eq!(migrated["history"], json!({"2026-12-30":12,"2026-12-31":7}));
        assert_eq!(migrated["changed"], true);

        let unchanged = migrate_xp_history(&json!({
            "state":{"xt":12,"xh":{"2026-12-30":12}},
            "today":"2026-12-30",
            "cutoff":"2026-12-30"
        }));
        assert_eq!(unchanged["changed"], false);
        assert_eq!(unchanged["history"], json!({"2026-12-30":12}));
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

    #[test]
    fn extracts_course_lesson_metadata_in_stable_order() {
        let outline = course_outline(&json!({
            "course": {
                "name":"Programa",
                "units":[
                    {"id":"u1","n":1,"section":2,"title":"Unidad","subjectId":"math",
                     "nodes":[
                        {"id":"node1","title":"Tema","lessons":["a","b"]},
                        {"kind":"boss","lessonId":"boss-1"},
                        {"kind":"intro","lessonId":"intro-1"},
                        {"id":"node2","lessonId":"a"}
                     ]}
                ]
            }
        }));
        assert_eq!(outline["lessonIds"], json!(["a", "b"]));
        assert_eq!(outline["locations"][0]["title"], "Tema · Lección 1 de 2");
        assert_eq!(outline["locations"][0]["subjectName"], "math");
        assert_eq!(outline["locations"][0]["index"], 1);
        assert_eq!(outline["locations"][1]["nodeLessonCount"], 2);
    }

    #[test]
    fn generates_the_unit_three_review_report_in_rust() {
        let report = revision_unit_3_report(&json!({
            "courses":[{
                "id":"ingenieria-computacion",
                "units":[
                    {"n":2,"section":1,"title":"Ignorada","nodes":[]},
                    {"n":3,"section":2,"title":"Sociedad | y economía","place":"Lugar\nA","nodes":[
                        {"title":"Tema","lessons":["lesson-a"]}
                    ]}
                ]
            }],
            "lessons":{"lesson-a":[
                {"t":"mc","q":"Pregunta | uno","o":["Correcta"],"a":0,"why":"Justificación"},
                {"t":"type","q":"Pregunta dos","a":["x","y"],"why":"Otra","challengeKind":"profundidad"}
            ]}
        }));
        let markdown = report["markdown"].as_str().unwrap();
        assert_eq!(report["questionCount"], 2);
        assert!(markdown.contains("## Sección 2 · Sociedad \\| y economía\n_Lugar A_"));
        assert!(markdown.contains("| ☐ | Pregunta \\| uno | Correcta | Justificación |"));
        assert!(markdown.contains("| ☐ | Pregunta dos _(reto profundidad)_ | x / y | Otra |"));
        assert!(!markdown.contains("Ignorada"));
        assert!(markdown.ends_with("_Total de preguntas listadas: 2._\n"));
    }

    #[test]
    fn reports_missing_curriculum_data_instead_of_emitting_an_empty_report() {
        let result = revision_unit_3_report(&json!({"courses":[],"lessons":{}}));
        assert!(result["error"].as_str().unwrap().contains("programa"));
        assert!(result.get("markdown").is_none());
    }

    #[test]
    fn arranges_practice_with_warmup_and_alternates_lessons() {
        let arranged = arrange_exercises(&json!([
            {"_lessonId":"a","_risk":0.9,"_why":"x","id":"a1"},
            {"_lessonId":"a","_risk":0.8,"_why":"x","id":"a2"},
            {"_lessonId":"b","_risk":0.6,"_why":"x","id":"b1"},
            {"_lessonId":"c","_risk":0.2,"_why":"x","id":"c1"}
        ]));
        assert_eq!(
            arranged
                .as_array()
                .unwrap()
                .iter()
                .map(|item| item["id"].as_str().unwrap())
                .collect::<Vec<_>>(),
            ["c1", "a1", "b1", "a2"]
        );
        assert!(arranged
            .as_array()
            .unwrap()
            .iter()
            .all(|item| item.get("_risk").is_none() && item.get("_why").is_none()));
    }

    #[test]
    fn interleaves_challenges_without_reordering_regular_exercises() {
        let items = json!([
            {"id":"a"},{"id":"b"},{"id":"c"},{"id":"d"},
            {"id":"depth","challengeKind":"depth"},
            {"id":"counter","challengeKind":"counterintuitive"}
        ]);
        let mut saw_one = false;
        let mut saw_both = false;
        for seed in (0..100).map(|i| f64::from(i) / 100.0) {
            let output = interleave_challenges(&json!({"items":items,"randomSeed":seed}));
            let rows = output.as_array().unwrap();
            let regular = rows
                .iter()
                .filter(|item| item.get("challengeKind").is_none())
                .map(|item| item["id"].as_str().unwrap())
                .collect::<Vec<_>>();
            let challenges = rows
                .iter()
                .filter(|item| item.get("challengeKind").is_some())
                .collect::<Vec<_>>();
            assert_eq!(regular, ["a", "b", "c", "d"]);
            assert!((1..=2).contains(&challenges.len()));
            let positions = rows
                .iter()
                .enumerate()
                .filter_map(|(index, item)| item.get("challengeKind").map(|_| index))
                .collect::<Vec<_>>();
            assert!(positions[0] > 0 && *positions.last().unwrap() < rows.len() - 1);
            assert!(positions.len() < 2 || positions[1] - positions[0] > 1);
            saw_one |= challenges.len() == 1;
            saw_both |= challenges.len() == 2;
        }

        assert!(saw_one && saw_both);
        let unchanged = json!([
            {"id":"challenge","challengeKind":"depth"},
            {"id":"regular"}
        ]);
        assert_eq!(
            interleave_challenges(&json!({"items":unchanged,"randomSeed":0.4})),
            unchanged
        );
    }

    #[test]
    fn selects_daily_challenges_with_the_legacy_seeded_order() {
        let slots = json!([
            ["xp", "time", "les", "ok", "ft", "ai", "prac", "order", "slide", "typed"],
            [
                "xp", "time", "combo", "les", "perf", "ok", "ft", "ai", "prac", "fast", "chain",
                "order", "slide", "typed"
            ],
            [
                "xp", "time", "combo", "les", "perf", "ok", "ft", "ai", "fast", "chain", "order",
                "slide", "typed"
            ]
        ]);
        assert_eq!(
            daily_challenge_ids(&json!({"seed":"2026-12-31","slots":slots})),
            json!(["xp", "prac", "time"])
        );
        assert_eq!(
            daily_challenge_ids(&json!({
                "seed":"2027-01-01",
                "slots":[
                    ["xp","time","les","ok","ft","ai","prac","order","slide","typed"],
                    ["xp","time","combo","les","perf","ok","ft","ai","prac","fast","chain","order","slide","typed"],
                    ["xp","time","combo","les","perf","ok","ft","ai","fast","chain","order","slide","typed"]
                ]
            })),
            json!(["slide", "ai", "chain"])
        );
    }

    #[test]
    fn builds_daily_quest_cards_and_progress_in_rust() {
        let output = daily_quests(&json!({
            "seed":"2026-12-31",
            "state":{
                "xt":20,
                "dc":{"prac":1,"sec":300},
                "dq":{"done":{"0":1},"got":{}}
            }
        }));
        let quests = output["quests"].as_array().unwrap();
        assert_eq!(quests.len(), 3);
        assert_eq!(
            quests
                .iter()
                .map(|quest| quest["id"].as_str().unwrap())
                .collect::<Vec<_>>(),
            ["xp", "prac", "time"]
        );
        assert_eq!(quests[0]["text"], "Gana 20 EXP");
        assert_eq!(quests[0]["done"], true);
        assert_eq!(quests[1]["text"], "Completa 2 prácticas");
        assert_eq!(quests[1]["shown"], 1.0);
        assert_eq!(quests[1]["done"], false);
        assert_eq!(quests[2]["shown"], 5.0);
        assert_eq!(
            quests
                .iter()
                .map(|quest| quest["gems"].as_u64().unwrap())
                .collect::<Vec<_>>(),
            [10, 20, 40]
        );
        assert_eq!(output["monthGems"], 60);
    }

    #[test]
    fn calculates_score_levels_and_preserves_javascript_addition() {
        assert_eq!(
            score_level(&json!({"score":50})),
            json!({"score":50,"lvl":2,"into":0,"need":60,"pct":0.0})
        );
        assert_eq!(score_level(&json!({"score":-2}))["lvl"], 1);
        assert_eq!(score_level(&json!({"score":4_294_967_297_u64}))["score"], 1);
        let updated = update_score(&json!({"score":49,"amount":10}));
        assert_eq!(updated["score"].as_f64(), Some(59.0));
        assert_eq!(updated["before"], 1);
        assert_eq!(updated["after"], 2);
        assert_eq!(
            update_score(&json!({"score":"5","amount":10}))["score"],
            "510"
        );
    }

    #[test]
    fn picks_questions_without_repeated_question_ids() {
        let picked = pick_questions(&json!({
            "questions":[
                {"q":"same","id":1},
                {"q":"same","id":2},
                {"q":"other","id":3},
                {"q":"third","id":4}
            ],
            "limit":2,
            "randomSeed":0
        }));
        let picked = picked.as_array().unwrap();
        assert_eq!(picked.len(), 2);
        assert_ne!(picked[0]["q"], picked[1]["q"]);
    }

    #[test]
    fn plans_section_skip_questions_across_nonempty_pools() {
        let plan = section_skip_plan(&json!({
            "pools":[
                [{"q":"a1"},{"q":"a2"},{"q":"shared"}],
                [{"q":"b1"},{"q":"shared"},{"q":"b2"}],
                [{"q":"c1"},{"q":"c2"}]
            ],
            "randomSeed":0
        }));
        let questions = plan["list"].as_array().unwrap();
        let ids = questions
            .iter()
            .map(|question| question["q"].as_str().unwrap())
            .collect::<HashSet<_>>();
        assert_eq!(plan["N"], 7);
        assert_eq!(questions.len(), 7);
        assert_eq!(ids.len(), 7);
        assert_eq!(plan["maxWrong"], 1);
        assert_eq!(
            section_skip_plan(&json!({"pools":[],"randomSeed":0})),
            json!({"list":[],"N":0,"maxWrong":1})
        );
    }

    #[test]
    fn renders_the_application_shell_with_all_view_mount_points() {
        let shell = render_app_shell();
        let shell = shell.as_str().unwrap();
        for id in [
            "app",
            "view-learn",
            "view-practice",
            "view-leagues",
            "view-challenges",
            "view-achievements",
            "view-profile",
            "view-clans",
            "view-player",
            "view-shop",
            "view-settings",
            "view-guide",
            "lesson",
            "tutor",
            "toasts",
            "done",
        ] {
            assert!(shell.contains(&format!("id=\"{id}\"")));
        }
    }

    #[test]
    fn renders_quiz_theory_and_section_skip_templates_safely() {
        let question = render_quiz_question(&json!({
            "total":8,"done":3,"title":"<Quiz>","question":"<prompt>",
            "bullHtml":"<svg></svg>"
        }));
        let question = question.as_str().unwrap();
        assert!(question.contains("width:38%"));
        assert!(question.contains("&lt;Quiz&gt;"));
        assert!(question.contains("&lt;prompt&gt;"));
        assert!(question.contains("<svg></svg>"));

        let feedback = render_quiz_feedback(&json!({
            "correct":false,"why":"<unsafe>"
        }));
        assert!(feedback.as_str().unwrap().contains("&lt;unsafe&gt;"));
        assert!(render_quiz_finish(&json!({"bullHtml":"<svg></svg>"}))
            .as_str()
            .unwrap()
            .contains("<svg></svg>"));

        let theory = render_theory_card(&json!({
            "total":2,"done":1,"shown":true,"question":"<question>",
            "answer":"<answer>","why":"reason",
            "grades":[{"g":1,"label":"Again","hint":"<soon>"}]
        }));
        let theory = theory.as_str().unwrap();
        assert!(theory.contains("&lt;question&gt;"));
        assert!(theory.contains("&lt;answer&gt;"));
        assert!(theory.contains("data-g=\"1\""));
        assert!(theory.contains("&lt;soon&gt;"));
        assert!(render_theory_end(&json!({"total":1,"repeated":1}))
            .as_str()
            .unwrap()
            .contains("Repasaste 1 tarjeta. 1 volverán pronto."));

        let skip = render_skip_intro(&json!({
            "name":"Unidad <two>","total":4,"maxWrong":2,
            "bullHtml":"<svg></svg>"
        }));
        let skip = skip.as_str().unwrap();
        assert!(skip.contains("Unidad &lt;two&gt;"));
        assert!(skip.contains("máximo 2 errores"));
        assert!(skip.contains("<svg></svg>"));
    }

    #[test]
    fn renders_duel_lobby_and_play_state_with_escaped_values() {
        assert!(render_duel(&json!({"view":"loading"}))
            .as_str()
            .unwrap()
            .contains("Cargando duelos"));
        assert!(render_duel(&json!({"view":"error","message":"<offline>"}))
            .as_str()
            .unwrap()
            .contains("&lt;offline&gt;"));

        let lobby = render_duel(&json!({
            "current":{"incoming":[{"id":"invite\"&","from":"<rival>","courseId":"math","tier":2}]},
            "programs":[{
                "id":"math","name":"<math>","badge":"📘",
                "tiers":[{"tier":1,"label":"Base"},{"tier":2,"label":"<medio>"}]
            }],
            "programId":"math","tier":2,"message":"<error>","pick":true,
            "friends":[{"id":"friend","name":"<friend>","initial":"<","avatarColor":30}]
        }));
        let lobby = lobby.as_str().unwrap();
        assert!(lobby.contains("data-id=\"invite&quot;&amp;\""));
        assert!(lobby.contains("<b>&lt;rival&gt;</b> te reta · &lt;math&gt; · Medio"));
        assert!(lobby.contains("&lt;medio&gt;"));
        assert!(lobby.contains("&lt;friend&gt;"));

        let active = render_duel(&json!({
            "programs":[{"id":"math","name":"Math"}],"serverNow":100,
            "message":"<wrong>",
            "duel":{
                "id":"d","state":"active","phase":"play","courseId":"math",
                "tier":1,"round":1,"rounds":{"base":3,"history":[]},
                "you":{"score":1},"opponent":{"name":"<rival>","score":0},
                "lockedUntil":200,"endsAt":500,"attemptsLeft":2,
                "problem":{"kind":"number","prompt":"<x>","hint":"<hint>"}
            }
        }));
        let active = active.as_str().unwrap();
        assert!(active.contains("&lt;rival&gt;"));
        assert!(active.contains("inputmode=\"decimal\""));
        assert!(active.contains("ESPERA…"));
        assert!(active.contains("&lt;wrong&gt;"));
        assert!(active.contains("data-a=\"forfeit\" data-id=\"d\""));
    }

    #[test]
    fn renders_onboarding_intro_league_and_score_templates_safely() {
        let onboarding = render_onboarding_step(&json!({
            "index":2,"steps":9,"say":"<hello>","bullHtml":"<svg></svg>",
            "grid":true,"rich":true,"canContinue":false,
            "options":[
                {"text":"<option>","description":"<detail>","iconHtml":"🎯","selected":true},
                {"text":"Level","iconBars":2}
            ],
            "info":[{"icon":"🧠","title":"Learn","description":"Stories"}],
            "notification":true,"notificationState":"yes"
        }));
        let onboarding = onboarding.as_str().unwrap();
        assert!(onboarding.contains("width:25%"));
        assert!(onboarding.contains("&lt;hello&gt;"));
        assert!(onboarding.contains("&lt;option&gt;"));
        assert!(onboarding.contains("&lt;detail&gt;"));
        assert!(onboarding.contains("class=\"sig\""));
        assert!(onboarding.contains("✓ ACTIVADOS"));
        assert!(onboarding.contains("<button class=\"big\" disabled>CONTINUAR"));

        assert!(render_intro_shell(&json!({"width":320,"height":180}))
            .as_str()
            .unwrap()
            .contains("<canvas width=\"320\" height=\"180\""));
        assert_eq!(
            render_intro_dots(&json!({"count":3,"index":1})),
            "<i class=\"on\"></i><i class=\"on\"></i><i class=\"\"></i>"
        );

        let league = render_league_result(&json!({
            "bullHtml":"<svg class=\"bull\"></svg>",
            "badgeHtml":"<svg class=\"badge\"></svg>",
            "title":"<promotion>","text":"Place <1>"
        }));
        let league = league.as_str().unwrap();
        assert!(league.contains("<svg class=\"bull\"></svg>"));
        assert!(league.contains("&lt;promotion&gt;"));
        assert!(league.contains("Place &lt;1&gt;"));

        let score = render_score_scene(&json!({
            "from":10,"to":30,"badge":"📘","title":"<score>",
            "up":true,"previousLevel":1,"level":2,"need":50,"into":20,
            "previousPct":30,"bullHtml":"<svg></svg>"
        }));
        let score = score.as_str().unwrap();
        assert!(score.contains("data-sc='{&quot;f&quot;:10,&quot;t&quot;:30}'"));
        assert!(score.contains("&lt;score&gt;"));
        assert!(score.contains("¡Nivel 2!"));
        assert!(score.contains("faltan 30 para el siguiente."));
        assert!(score.contains("width:30%"));
        assert!(
            render_score_overlay(&json!({"sceneHtml":"<div>scene</div>"}))
                .as_str()
                .unwrap()
                .contains("<div class=\"ovc wide\"><div>scene</div>")
        );
    }

    #[test]
    fn renders_language_toast_header_and_boot_templates_safely() {
        let picker = render_language_picker_shell(&json!({
            "label":"<Español>","code":"ES","placeholder":"Search <language>",
            "id":"picker\"&","count":"7,910"
        }));
        let picker = picker.as_str().unwrap();
        assert!(picker.contains("&lt;Español&gt;"));
        assert!(picker.contains("placeholder=\"Search &lt;language&gt;\""));
        assert!(picker.contains("id=\"picker&quot;&amp;-results\""));

        let options = render_language_options(&json!({
            "selectedCode":"es","items":[
                {"code":"es","name":"Spanish <name>","label":"Español"},
                {"code":"en","name":"English","label":"English"}
            ]
        }));
        let options = options.as_str().unwrap();
        assert!(options.contains("aria-selected=\"true\""));
        assert!(options.contains("title=\"Spanish &lt;name&gt;\""));
        assert!(render_language_options(&json!({"items":[]}))
            .as_str()
            .unwrap()
            .contains("No se encontraron"));

        let toast = render_toast(&json!({
            "iconHtml":"<svg></svg>","kicker":"<Kicker>","title":"<Title>","text":"<Text>"
        }));
        let toast = toast.as_str().unwrap();
        assert!(toast.contains("<svg></svg>"));
        assert!(toast.contains("&lt;Kicker&gt;"));
        assert!(toast.contains("&lt;Title&gt;"));
        assert!(toast.contains("&lt;Text&gt;"));

        let course = render_header_pop(&json!({
            "kind":"course",
            "courses":[{"id":"math","name":"<Math>","badge":"📘","level":"Base",
                "statusLabel":"Disponible","scoreLevel":3,"selected":true}],
            "upcoming":[{"name":"<Physics>","badge":"🧲","level":"Próximamente"}]
        }));
        let course = course.as_str().unwrap();
        assert!(course.contains("data-course=\"math\""));
        assert!(course.contains("&lt;Math&gt;"));
        assert!(course.contains("Nivel 3"));
        assert!(course.contains("&lt;Physics&gt;"));

        let streak = render_header_pop(&json!({
            "kind":"streak","streak":1,"todayDone":true,"protectors":2,"bestStreak":9,
            "days":[{"label":"L","on":true,"now":true}]
        }));
        let streak = streak.as_str().unwrap();
        assert!(streak.contains("1 día de racha"));
        assert!(streak.contains("¡Hoy ya cumpliste!"));
        assert!(streak.contains("class=\"on now\""));

        let hp = render_header_pop(&json!({
            "kind":"hp","hp":2,"maxHp":5,"infinite":false,"full":false,
            "timeLeft":"<2 h>","price":10,"canBuy":false
        }));
        let hp = hp.as_str().unwrap();
        assert!(hp.contains("&lt;2 h&gt;"));
        assert!(hp.contains("data-hp disabled"));
        assert_eq!(hp.matches("class=\"e\"").count(), 3);
        assert!(render_header_pop(&json!({"kind":"gems","gems":42}))
            .as_str()
            .unwrap()
            .contains("Tienes 42 gemas"));

        assert!(render_boot_error(&json!({"kind":"error"}))
            .as_str()
            .unwrap()
            .contains("id=\"boot-error-detail\""));
        assert!(render_boot_error(&json!({"kind":"offline"}))
            .as_str()
            .unwrap()
            .contains("id=\"boot-retry\""));
    }

    #[test]
    fn renders_lesson_summary_and_exercise_widgets_safely() {
        let result = render_lesson_summary(&json!({
            "kind":"result","mascotHtml":"<svg class=\"bull\"></svg>",
            "avatarHtml":"<svg class=\"avatar\"></svg>","title":"<finished>",
            "message":"<message>",
            "metrics":[{"color":"#ffc800","label":"EXP","value":"⚡ 15"}]
        }));
        let result = result.as_str().unwrap();
        assert!(result.contains("<svg class=\"bull\"></svg>"));
        assert!(result.contains("<svg class=\"avatar\"></svg>"));
        assert!(result.contains("&lt;finished&gt;"));
        assert!(result.contains("&lt;message&gt;"));

        let quests = render_lesson_summary(&json!({
            "kind":"quests","quests":[{
                "icon":"🎯","text":"<daily>","done":true,"percent":50,
                "shown":1,"total":2,"chestHtml":"<svg></svg>"
            }]
        }));
        let quests = quests.as_str().unwrap();
        assert!(quests.contains("class=\"qr ok\""));
        assert!(quests.contains("&lt;daily&gt;"));
        assert!(quests.contains("data-w=\"50\""));
        assert!(quests.contains("<svg></svg>"));

        assert!(render_exercise_widget(&json!({
            "kind":"mc","options":[{"text":"<choice>","translated":true}]
        }))
        .as_str()
        .unwrap()
        .contains("data-no-translate=\"true\">&lt;choice&gt;"));
        assert!(
            render_exercise_widget(&json!({"kind":"type","placeholder":"<hint>"}))
                .as_str()
                .unwrap()
                .contains("&lt;hint&gt;")
        );
        assert_eq!(
            render_exercise_widget(&json!({"kind":"order"})),
            "<div class=\"slot\"></div><div class=\"chips\"></div>"
        );
        assert!(render_exercise_widget(&json!({"kind":"slide"}))
            .as_str()
            .unwrap()
            .contains("Posición x"));

        let code = render_code_exercise(&json!({
            "hasCases":true,
            "languages":[{"id":"js\"&","name":"JavaScript <modern>"}]
        }));
        let code = code.as_str().unwrap();
        assert!(code.contains("value=\"js&quot;&amp;\""));
        assert!(code.contains("JavaScript &lt;modern&gt;"));
        assert!(code.contains("class=\"term\""));
        assert!(!render_code_exercise(&json!({"hasCases":false}))
            .as_str()
            .unwrap()
            .contains("class=\"term\""));

        let graph = render_slide_graph(&json!({"x":1.5}));
        let graph = graph.as_str().unwrap();
        assert!(graph.contains("M10 190.0H310M160.0 5V195"));
        assert!(graph.contains("circle cx=\"235.0\" cy=\"145.0\""));
        assert!(!graph.contains("NaN"));
    }

    #[test]
    fn renders_game_stage_controls_and_world_talk_shells_safely() {
        let run = render_game_stage(&json!({"width":192,"height":108,"boss":false}));
        let run = run.as_str().unwrap();
        assert!(run.contains("<canvas width=\"192\" height=\"108\""));
        assert!(!run.contains("class=\"bhud\""));
        let boss = render_game_stage(&json!({"width":192,"height":108,"boss":true}));
        assert!(boss.as_str().unwrap().contains("class=\"bhud\""));

        let run_controls = render_game_controls(&json!({"kind":"run"}));
        let run_controls = run_controls.as_str().unwrap();
        assert!(run_controls.contains("data-k=\"r\""));
        assert!(run_controls.contains("data-a=\"jump\""));
        assert!(!run_controls.contains("data-a=\"atk\""));
        let boss_controls = render_game_controls(&json!({
            "kind":"boss","meleeName":"<Sword>","rangedName":"Bow & Arrow"
        }));
        let boss_controls = boss_controls.as_str().unwrap();
        assert!(boss_controls.contains("&lt;Sword&gt;"));
        assert!(boss_controls.contains("Bow &amp; Arrow"));
        assert!(boss_controls.contains("data-a=\"atk\""));
        assert_eq!(
            render_world_talk_shell(),
            "<b></b><p></p><i class=\"nx\">▼</i>"
        );
    }

    #[test]
    fn computes_path_stages_from_completion_and_started_progress() {
        let units = json!([
            {"id":"u1","etapa":1,"nodes":[{"lessons":["a","b"]}]},
            {"id":"u2","etapa":2,"nodes":[{"lessonId":"c"}]},
            {"id":"u3","etapa":3,"nodes":[{"lessonId":"d"}]}
        ]);
        let started_later = path_stage_view(&json!({
            "units":units,
            "progress":{"a":true,"d":true},
            "picked":2
        }));
        assert_eq!(started_later["etapa"], 3);
        assert_eq!(started_later["prev"], 2);
        assert_eq!(started_later["shown"][0]["id"], "u3");
        assert_eq!(started_later["next"], Value::Null);

        let completed_first = path_stage_view(&json!({
            "units":units,
            "progress":{"a":true,"b":true},
            "picked":2
        }));
        assert_eq!(completed_first["etapa"], 2);
        assert_eq!(completed_first["prev"], 1);
        assert_eq!(completed_first["next"]["id"], "u3");
        assert!(!completed_first["nextOpen"].as_bool().unwrap());
    }

    #[test]
    fn renders_adventure_question_and_feedback_panels_safely() {
        let question = render_game_question_panel(&json!({
            "challenge":"<challenge>","challengeKind":"deep","challengeTranslated":true,
            "name":"<wolf>","nameTranslated":true,
            "question":"<ask>","questionTranslated":true,
            "button":"Go &","buttonTranslated":true,
            "showSkip":true,"skipTitle":"title \" <","skipLabel":"skip &",
            "skipTranslated":true
        }));
        let question = question.as_str().unwrap();
        assert!(question
            .contains("class=\"rchallenge deep\" data-no-translate=\"true\">&lt;challenge&gt;"));
        assert!(question.contains("class=\"rwho\" data-no-translate=\"true\">&lt;wolf&gt;"));
        assert!(question.contains("class=\"rq\" data-no-translate=\"true\">&lt;ask&gt;"));
        assert!(question
            .contains("class=\"big rgo\" data-no-translate=\"true\" disabled>Go &amp;</button>"));
        assert!(question.contains(
            "title=\"title &quot; &lt;\" data-no-translate=\"true\">skip &amp;</button>"
        ));
        assert!(question.contains("<div class=\"rbox\"></div>"));

        let feedback = render_game_feedback_panel(&json!({
            "good":false,"title":"<wrong>","titleTranslated":true,
            "text":"Check & try","textTranslated":false,
            "button":"Again","buttonTranslated":true
        }));
        let feedback = feedback.as_str().unwrap();
        assert!(feedback.contains("class=\"rfb no\""));
        assert!(feedback.contains("<b data-no-translate=\"true\">&lt;wrong&gt;</b>"));
        assert!(feedback.contains("<p>Check &amp; try</p>"));
        assert!(feedback
            .contains("<button class=\"big\" data-no-translate=\"true\" disabled>Again</button>"));
    }

    #[test]
    fn renders_sidebar_and_banner_markup_with_escaped_dynamic_text() {
        let stats = render_stats(&json!({
            "badge":"<img src=x>",
            "level":3,
            "streak":2,
            "gems":10,
            "hp":4,
            "infinite":false
        }));
        assert!(stats.as_str().unwrap().contains("&lt;img src=x&gt;"));

        let banner = render_banner(&json!({
            "etapa":1,
            "n":2,
            "section":3,
            "title":"<script>alert(1)</script>",
            "id":"a\"b"
        }));
        let banner = banner.as_str().unwrap();
        assert!(banner.contains("&lt;script&gt;alert(1)&lt;/script&gt;"));
        assert!(banner.contains("data-guide=\"a&quot;b\""));

        let quests = render_quests(&json!({"quests":[{
            "icon":"✨",
            "text":"<b>inseguro</b>",
            "done":true,
            "v":1,
            "n":2
        }]}));
        let quests = quests.as_str().unwrap();
        assert!(quests.contains("&lt;b&gt;inseguro&lt;/b&gt; ✓"));
        assert!(quests.contains("width:50%"));
        assert!(quests.contains(";background:var(--g)"));

        let league = render_league(&json!({
            "badgeHtml":"<svg aria-hidden=\"true\"></svg>",
            "league":"Bronce",
            "division":"II",
            "from":4,
            "rows":[{"id":"x\" onfocus=\"bad","n":"<img>","xp":12,"me":true}]
        }));
        let league = league.as_str().unwrap();
        assert!(league.contains("<svg aria-hidden=\"true\"></svg>"));
        assert!(league.contains("data-player=\"x&quot; onfocus=&quot;bad\""));
        assert!(league.contains("&lt;img&gt;"));
        assert!(league.contains("<span>#5</span>"));
        assert!(league.contains("lrb me"));

        let pop = render_path_pop(&json!({
            "locked":false,
            "title":"Tema <avanzado>",
            "id":"node",
            "introNode":false,
            "introUnseen":true,
            "boss":false,
            "real":false,
            "hasLessons":true,
            "completedCount":1,
            "lessonCount":3,
            "exerciseCount":4,
            "done":false
        }));
        let pop = pop.as_str().unwrap();
        assert!(pop.contains("Tema &lt;avanzado&gt;"));
        assert!(pop.contains("Cinemática introductoria · historia y conceptos"));
        assert!(pop.contains("EMPEZAR +70 EXP"));

        let locked = render_path_pop(&json!({
            "locked":true,
            "title":"Bloqueado",
            "id":"locked",
            "description":"<script>"
        }));
        assert!(locked.as_str().unwrap().contains("&lt;script&gt;"));

        let skip = render_path_skip(&json!({"n":2,"section":3}));
        assert!(skip
            .as_str()
            .unwrap()
            .contains("aria-label=\"Saltar a la Unidad 2, Sección 3 con una prueba\""));

        let next = render_next_stage(&json!({
            "isOpen":false,
            "name":"Etapa <dos>",
            "about":"Descripción",
        }));
        assert!(next.as_str().unwrap().contains("🔒 Etapa &lt;dos&gt;"));
        assert!(next.as_str().unwrap().contains("¿SALTAR AQUÍ?"));
        let unit = render_path_unit(&json!({
            "place":"<lugar>",
            "hero":"héroe",
            "note":"nota",
            "nodes":[{}, {}, {}]
        }));
        let unit = unit.as_str().unwrap();
        assert!(unit.contains("&lt;lugar&gt; · héroe"));
        assert_eq!(unit.matches("class=\"nw\"").count(), 3);
        assert!(unit.contains("margin-left:-90px"));
        assert_eq!(
            render_previous_stage(&json!(3)),
            " <button class=\"prevstage\">← Etapa 3</button>".trim()
        );

        let practice = render_practice_home(&json!({
            "title":"<Repaso>",
            "subtitle":"Subtítulo",
            "hasWeaknesses":true,
            "active":true,
            "lowHealth":true,
            "guest":false,
            "duelEnabled":true,
            "theoryTotal":2,
            "theoryDue":1,
            "theoryFresh":3,
            "planText":"Plan local",
            "showRetention":true,
            "retainedNow":0.5,
            "retainedIn7":0.25,
            "coachBusy":false,
            "aiPlan":false,
            "weak":[{"title":"<Tema>","explanation":"Explicación","icon":"✨","strength":0.75,"lessonIds":["a","b"]}]
        }));
        let practice = practice.as_str().unwrap();
        assert!(practice.contains("&lt;Repaso&gt;"));
        assert!(practice.contains("data-review-lessons=\"a,b\""));
        assert!(practice.contains("width:50%"));
        assert!(practice.contains("dominas ~75 %"));
    }

    #[test]
    fn renders_challenge_and_achievement_screens_with_escaped_user_content() {
        let challenges = render_challenges(&json!({
            "month":{
                "name":"Diciembre","next":"Enero","left":1,"goal":10,
                "n":5,"done":false,"color":"#ffc800"
            },
            "timeLeft":"3 HORAS",
            "clockHtml":"<svg class=\"clock\"></svg>",
            "currentMedalHtml":"<svg class=\"current\"></svg>",
            "quests":[{
                "state":"ready","done":true,"icon":"🎯","text":"<reto>",
                "n":2,"shown":2,"v":2,"gems":20,"slot":1,
                "title":"Abrir cofre: +20 gemas","chestHtml":"<svg class=\"chest\"></svg>"
            }],
            "medals":[
                {"next":true,"medalHtml":"<svg></svg>","title":"Próxima"},
                {"title":"En curso","subtitle":"En curso · 5 / 10"}
            ]
        }));
        let main = challenges["main"].as_str().unwrap();
        assert!(main.contains("1 DÍA"));
        assert!(main.contains("aria-valuenow=\"5\""));
        assert!(main.contains("&lt;reto&gt;"));
        assert!(main.contains("class=\"chest ready\""));
        assert!(challenges["medals"]
            .as_str()
            .unwrap()
            .contains("class=\"mr next\""));

        let shell = render_achievements_shell(&json!({
            "doneText":"1","totalText":"2","gemsText":"5","percent":50,
            "query":"<busca>",
            "difficulties":[{"index":0,"color":"#fff","name":"Fácil","won":1,"total":2,"selected":true,"faceHtml":"<svg></svg>"}],
            "categories":[{"key":"all","name":"Todos","icon":"✨","count":2,"selected":true}]
        }));
        let shell = shell.as_str().unwrap();
        assert!(shell.contains("value=\"&lt;busca&gt;\""));
        assert!(shell.contains("data-diff=\"0\""));
        assert!(shell.contains("data-cat=\"all\""));

        let results = render_achievement_results(&json!({
            "empty":false,
            "remaining":3,
            "items":[{
                "hidden":false,"unlocked":false,"isNew":false,"color":"#58cc02",
                "faceHtml":"<svg></svg>","name":"<logro>","description":"Descripción",
                "difficulty":"Normal","gems":10,
                "progress":{"max":10,"value":2,"width":25,"valueText":"2","maxText":"10"}
            }]
        }));
        let list = results["list"].as_str().unwrap();
        assert!(list.contains("&lt;logro&gt;"));
        assert!(list.contains("width:25%"));
        assert!(results["more"]
            .as_str()
            .unwrap()
            .contains("Mostrar más (3)"));
    }
}
