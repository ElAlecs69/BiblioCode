const wasmUrl = new URL('./client_logic.wasm', import.meta.url);

async function wasmBytes() {
  if (typeof process !== 'undefined' && process.versions?.node) {
    const {readFile} = await import('node:fs/promises');
    return readFile(wasmUrl);
  }
  const response = await fetch(wasmUrl);
  if (!response.ok) throw new Error(`No se pudo cargar client_logic.wasm: HTTP ${response.status}`);
  return response.arrayBuffer();
}

const {instance} = await WebAssembly.instantiate(await wasmBytes(), {});
const {
  memory,
  alloc,
  dealloc,
  normalize,
  iso_mix_component,
  iso_smoothstep,
  game_clamp,
  bkt_update,
  next_half_life,
  recall_at,
  days_until_recall,
  lesson_models_json,
  build_topics_json,
  weak_topics_json,
  due_topics_json,
  summarize_json,
  compose_session_json,
  apply_learning_event_json,
  build_learning_event_json,
  append_learning_event_json,
  trim_learning_history_json,
  rebuild_learning_rollups_json,
  lesson_statistics_json,
  grade_exercise_json,
  grade_lesson_answer_json,
  aggregate_lesson_completion_json,
  select_replacement_exercise_json,
  normalize_code_output_json,
  achievement_stats_json,
  filter_achievements_json,
  achievement_condition_json,
  achievement_status_json,
  evaluate_achievements_json,
  initialize_local_state_json,
  normalize_preferences_json,
  merge_preferences_json,
  queue_xp_json,
  prepare_xp_batch_json,
  settle_xp_batch_json,
  is_guest_session_json,
  session_store_key_json,
  google_client_session_json,
  normalize_api_response_json,
  syncable_account_state_json,
  should_adopt_server_state_json,
  sanitize_guest_xp_history_json,
  merge_conflict_state_json,
  coach_facts_json,
  local_study_plan_json,
  rollover_state_json,
  migrate_xp_history_json,
  matches_code_output_json,
  fresh_theory_card_json,
  theory_card_json,
  review_theory_card_json,
  grade_theory_session_json,
  build_theory_session_json,
  count_theory_json,
  select_adaptive_exercise_json,
  tune_lesson_exercises_json,
  course_reports_json,
  course_outline_json,
  revision_unit_3_report_json,
  arrange_exercises_json,
  interleave_challenges_json,
  prepare_lesson_session_json,
  daily_challenge_ids_json,
  daily_quests_json,
  sync_daily_quests_json,
  claim_daily_quest_json,
  gain_xp_json,
  gain_gems_json,
  track_progress_json,
  ensure_battle_pass_json,
  build_practice_plan_json,
  build_weakness_plan_json,
  rank_exercises_json,
  score_config_json,
  render_app_shell_json,
  country_catalog_json,
  country_lookup_json,
  country_flag_json,
  league_catalog_json,
  league_standing_json,
  league_cycle_json,
  merge_league_settlement_json,
  league_result_presentation_json,
  monthly_challenges_catalog_json,
  shop_catalog_json,
  shop_item_json,
  shop_item_view_json,
  shop_store_view_json,
  shop_reward_json,
  shop_rotation_json,
  shop_pass_view_json,
  apply_shop_action_json,
  secret_gem_reward_json,
  secret_discovery_json,
  render_stats_json,
  render_banner_json,
  render_quests_json,
  render_league_json,
  render_path_pop_json,
  render_path_skip_json,
  render_quiz_question_json,
  render_quiz_feedback_json,
  render_quiz_finish_json,
  render_theory_card_json,
  render_theory_end_json,
  render_skip_intro_json,
  path_stage_view_json,
  path_node_status_json,
  render_path_unit_json,
  render_next_stage_json,
  render_previous_stage_json,
  practice_home_model_json,
  render_practice_home_json,
  render_challenges_json,
  render_achievements_shell_json,
  render_achievement_results_json,
  render_settings_json,
  render_guide_json,
  render_guide_body_json,
  filter_guide_content_json,
  render_profile_json,
  profile_defaults_json,
  profile_avatar_json,
  profile_avatar_payload_json,
  normalize_profile_save_json,
  profile_statistics_json,
  render_profile_people_json,
  render_profile_editor_json,
  render_shop_json,
  render_leagues_json,
  render_league_group_json,
  league_group_model_json,
  render_league_board_json,
  league_board_model_json,
  render_clans_json,
  clan_member_ranking_json,
  render_clan_chat_shell_json,
  render_clan_chat_messages_json,
  render_clan_war_json,
  render_duel_json,
  render_onboarding_step_json,
  render_intro_shell_json,
  render_intro_dots_json,
  render_league_result_json,
  render_score_scene_json,
  render_score_overlay_json,
  render_language_picker_shell_json,
  render_language_options_json,
  render_toast_json,
  render_header_pop_json,
  render_boot_error_json,
  render_lesson_summary_json,
  week_activity_days_json,
  lesson_summary_copy_json,
  lesson_summary_steps_json,
  render_exercise_widget_json,
  render_code_exercise_json,
  render_slide_graph_json,
  render_xp_chart_json,
  render_xp_panel_json,
  render_league_badge_json,
  render_difficulty_face_json,
  social_ui_json,
  iso_helpers_json,
  game_sprite_draw_json,
  intro_draw_json,
  intro_geometry_plot_json,
  pixel_draw_json,
  game_timers_json,
  render_game_stage_json,
  render_game_controls_json,
  game_fx_burst_json,
  game_fx_step_json,
  advance_run_state_json,
  resolve_run_answer_json,
  advance_boss_hero_json,
  advance_boss_ai_json,
  advance_boss_combat_json,
  stun_boss_hero_json,
  advance_boss_finish_json,
  resolve_boss_answer_json,
  resume_boss_round_json,
  begin_boss_death_json,
  finish_boss_win_json,
  person_sprite_json,
  sky_gradient_json,
  sprite_enemy_box_json,
  sprite_shade_channel,
  render_world_talk_shell_json,
  tutor_prompt_json,
  tutor_error_message_json,
  render_game_question_panel_json,
  render_game_feedback_panel_json,
  render_gate_json,
  render_landing_json,
  render_landing_google_json,
  render_player_json,
  score_cost_json,
  score_level_json,
  update_score_json,
  my_courses_json,
  migrate_course_state_json,
  compose_curriculum_json,
  mark_lessons_done_json,
  settle_lesson_json,
  evaluate_skip_log_json,
  non_revealing_hint_json,
  hint_does_not_expose_explanation_json,
  pick_questions_json,
  practice_heart_set_json,
  create_placement_plan_json,
  placement_progress_json,
  placement_summary_json,
  section_skip_plan_json,
  section_skip_progress_plan_json,
  duel_expression_json,
} = instance.exports;
const encoder = new TextEncoder();
const decoder = new TextDecoder();

export function normalizeAnswer(value) {
  if (typeof value !== 'string') throw new TypeError('Expected a string to normalize');
  const input = encoder.encode(value);
  const inputPointer = alloc(input.length);
  new Uint8Array(memory.buffer, inputPointer, input.length).set(input);

  const packed = normalize(inputPointer, input.length);
  dealloc(inputPointer, input.length);

  const outputPointer = Number(packed & 0xffff_ffffn);
  const outputLength = Number(packed >> 32n);
  const output = new Uint8Array(memory.buffer, outputPointer, outputLength).slice();
  dealloc(outputPointer, outputLength);
  return decoder.decode(output);
}

export function bktUpdate(p, correct, guess, learn, slip) {
  return bkt_update(p, correct ? 1 : 0, guess, learn, slip);
}

export function nextHalfLife(h, n, ok, gapDays) {
  return next_half_life(h, n, ok, gapDays);
}

export function recallAt(h, days) {
  return recall_at(h, days);
}

export function daysUntilRecall(h, target) {
  return days_until_recall(h, target);
}

export function isoMixComponent(from, to, amount) {
  return iso_mix_component(from, to, amount);
}

export function isoSmoothstep(edge0, edge1, value) {
  return iso_smoothstep(edge0, edge1, value);
}

export function gameClamp(value, min, max) {
  return game_clamp(value, min, max);
}

export function spriteShadeChannel(channel, factor) {
  return sprite_shade_channel(channel, factor);
}

export function countryCatalog() {
  return callJson(country_catalog_json, {});
}

export function countryByCode(code) {
  return callJson(country_lookup_json, code);
}

export function countryFlag(code) {
  if (typeof code !== 'string') throw new TypeError('Expected an ISO country code');
  return callJson(country_flag_json, code);
}

export function leagueCatalog() {
  return callJson(league_catalog_json, {});
}

export function leagueStanding(input) {
  const result=callJson(league_standing_json, input);
  if(result.next===null)result.next=undefined;
  return result;
}

export function leagueResultPresentation(input) {
  return callJson(league_result_presentation_json, input);
}

export function monthlyChallengesCatalog() {
  return callJson(monthly_challenges_catalog_json, {});
}

export function shopCatalog() {
  return callJson(shop_catalog_json, {});
}

export function shopItem(id) {
  return callJson(shop_item_json, {id});
}

export function shopItemView(input) {
  return callJson(shop_item_view_json, input);
}

export function shopStoreView(input) {
  return callJson(shop_store_view_json, input);
}

export function shopReward(level, premium) {
  return callJson(shop_reward_json, {level, premium});
}

export function shopRotation(input) {
  return callJson(shop_rotation_json, input);
}

export function shopPassView(input) {
  return callJson(shop_pass_view_json, input);
}

export function shopApplyAction(input) {
  return callJson(apply_shop_action_json, input);
}

export function secretGemReward() {
  return callJson(secret_gem_reward_json, {});
}

export function secretDiscovery(input) {
  return callJson(secret_discovery_json, input);
}

export function lessonModels(events, courseId, now) {
  return callJson(lesson_models_json, {events, courseId, now});
}

export function buildTopics(course, bank, events, now) {
  return callJson(build_topics_json, {course, bank, events, now});
}

export function weakTopics(topics, limit=5) {
  return callJson(weak_topics_json, {topics, limit});
}

export function dueTopics(topics) {
  return callJson(due_topics_json, {topics});
}

export function summarize(course, bank, events, now) {
  return callJson(summarize_json, {course, bank, events, now});
}

export function composeSession(input) {
  return callJson(compose_session_json, input);
}

export function applyLearningEvent(input) {
  return callJson(apply_learning_event_json, input);
}

export function appendLearningEventState(input={}) {
  if(typeof append_learning_event_json!=='function')return null;
  return callJson(append_learning_event_json,input);
}

export function buildLearningEvent(input) {
  return callJson(build_learning_event_json, input);
}

export function trimLearningHistory(events) {
  return callJson(trim_learning_history_json, {events});
}

export function rebuildLearningRollups(input) {
  return callJson(rebuild_learning_rollups_json, input);
}

export function lessonStatistics(input) {
  return callJson(lesson_statistics_json, input);
}

export function gradeExercise(input) {
  return callJson(grade_exercise_json, input);
}

export function gradeLessonAnswer(input) {
  return callJson(grade_lesson_answer_json, input);
}

export function aggregateLessonCompletion(input) {
  return callJson(aggregate_lesson_completion_json, input);
}

export function selectReplacementExercise(input) {
  return callJson(select_replacement_exercise_json, input);
}

export function normalizeCodeOutput(value) {
  return callJson(normalize_code_output_json, value ?? null);
}

export function achievementStats(input) {
  return callJson(achievement_stats_json, input);
}

export function filterAchievements(input) {
  return callJson(filter_achievements_json, input);
}

export function achievementCondition(input) {
  return callJson(achievement_condition_json, input);
}

export function achievementStatus(input) {
  return callJson(achievement_status_json, input);
}

export function evaluateAchievements(input) {
  return callJson(evaluate_achievements_json, input);
}

// Temporary compatibility with the checked-in WASM binary.
// Rebuild the module with cargo run --release -p bibliocode-wasm-builder
// to move these two operations fully into Rust/WASM.
function normalizePreferencesFallback(input={}) {
  const output={
    sfx:1,music:1,anim:1,msg:1,ai:1,theme:'auto',
    url:'',model:'',key:'',
    lang:typeof input.defaultLanguage==='string'&&input.defaultLanguage?input.defaultLanguage:'es',
    translationUrl:typeof input.defaultTranslationUrl==='string'?input.defaultTranslationUrl:''
  };
  const saved=input.saved;
  if(!saved||typeof saved!=='object'||Array.isArray(saved))return output;
  for(const [key,value] of Object.entries(saved)){
    if(['sfx','music','anim','msg','ai'].includes(key)){
      if(typeof value==='boolean')output[key]=value?1:0;
      else if(typeof value==='number'&&(value===0||value===1))output[key]=value;
      continue;
    }
    if(['theme','url','model','key','lang','translationUrl'].includes(key)){
      const max={key:4096,url:2048,translationUrl:2048,lang:64,theme:80,model:128}[key];
      if(typeof value==='string'&&value.length<=max)output[key]=value;
      continue;
    }
    output[key]=value;
  }
  return output;
}

export function normalizePreferences(input) {
  return typeof normalize_preferences_json==='function'
    ?callJson(normalize_preferences_json,input)
    :normalizePreferencesFallback(input);
}

export function mergePreferences(input={}) {
  if(typeof merge_preferences_json==='function')return callJson(merge_preferences_json,input);
  const current=input.current&&typeof input.current==='object'&&!Array.isArray(input.current)?input.current:{};
  const patch=input.patch&&typeof input.patch==='object'&&!Array.isArray(input.patch)?input.patch:{};
  return normalizePreferencesFallback({
    ...input,
    saved:{...current,...patch}
  });
}


function queueXpFallback({queue={},amount=0}={}) {
  const next={...queue};
  if(Number.isFinite(Number(amount))&&Number(amount)>0){
    next.pending=Math.max(0,Math.floor(Number(next.pending)||0))+Math.floor(Number(amount));
  }
  return next;
}

function prepareXpBatchFallback({queue={},max=600}={}) {
  const next={...queue};
  if(next.inflight&&typeof next.inflight==='object'){
    return {queue:next,batch:next.inflight};
  }
  const pending=Math.max(0,Math.floor(Number(next.pending)||0));
  if(!pending)return {queue:next,batch:null};
  const limit=Number.isFinite(Number(max))&&Number(max)>=1?Math.floor(Number(max)):600;
  const xp=Math.min(pending,limit);
  const seq=Math.max(0,Math.floor(Number(next.seq)||0))+1;
  const batch={seq,xp};
  next.pending=pending-xp;
  next.seq=seq;
  next.inflight=batch;
  return {queue:next,batch};
}

function settleXpBatchFallback({queue={},seq}={}) {
  const next={...queue};
  if(next.inflight&&Number(next.inflight.seq)===Number(seq))next.inflight=null;
  return next;
}

export function queueXpState(input) {
  return typeof queue_xp_json==='function'
    ?callJson(queue_xp_json,input)
    :queueXpFallback(input);
}

export function prepareXpBatch(input) {
  return typeof prepare_xp_batch_json==='function'
    ?callJson(prepare_xp_batch_json,input)
    :prepareXpBatchFallback(input);
}

export function settleXpBatch(input) {
  return typeof settle_xp_batch_json==='function'
    ?callJson(settle_xp_batch_json,input)
    :settleXpBatchFallback(input);
}


export function isGuestSession(input) {
  return typeof is_guest_session_json==='function'
    ?callJson(is_guest_session_json,input)
    :(!input||input.provider==='guest'||input.id==='guest');
}

export function sessionStoreKey(input) {
  return typeof session_store_key_json==='function'
    ?callJson(session_store_key_json,input)
    :(!input||input.id==='guest'?'cq2':'cq2_'+input.id);
}

export function googleClientSession(input) {
  if(typeof google_client_session_json==='function')return callJson(google_client_session_json,input);
  const user=input?.user||{};
  return {
    id:user.id,
    name:user.name||user.email,
    email:user.email,
    pic:user.picture,
    provider:'google'
  };
}

function normalizeApiResponseFallback(input={}) {
  const status=Number(input.status)||0;
  if(input.ok)return {ok:true,data:input.body??null,unauthorized:false};
  const extra=input.body?.error&&typeof input.body.error==='object'?input.body.error:{};
  return {
    ok:false,
    unauthorized:status===401&&!input.quiet401,
    error:{
      status,
      code:extra.code||'error',
      message:extra.message||`Error ${status}`,
      extra
    }
  };
}

function mergeLeagueSettlementFallback({state={},response={}}={}) {
  const merged={...state};
  const cycleId=response.cycle?.id;
  const sameCycle=merged.cy===cycleId;
  merged.lg=response.level;
  merged.cy=cycleId;
  merged.wk=sameCycle
    ?Math.max(Number(merged.wk)||0,Number(response.cycleXp)||0)
    :response.cycleXp;
  const fresh=!!response.result&&(!merged.lres||merged.lres.cycle!==response.result.cycle);
  if(fresh)merged.lres=response.result;
  return {state:merged,fresh};
}

export function mergeLeagueSettlement(input) {
  return typeof merge_league_settlement_json==='function'
    ?callJson(merge_league_settlement_json,input)
    :mergeLeagueSettlementFallback(input);
}

export function leagueCycle(input={}) {
  if(typeof league_cycle_json==='function')return callJson(league_cycle_json,input);
  const DAYS=5,DAY=86400000,now=Number(input.now)||0;
  const period=DAYS*DAY,id=Math.floor(now/period),end=(id+1)*period,left=Math.max(0,end-now);
  const d=Math.floor(left/DAY),h=Math.floor(left%DAY/3600000),m=Math.floor(left%3600000/60000);
  const fraction=Math.max(0,Math.min(1,1-(end-now)/period));
  const timeLeft=d?`${d} d ${h} h`:h?`${h} h ${m} min`:`${m} min`;
  const level=Math.max(0,Math.min(50,Math.floor(Number(input.level)||0)));
  return {days:DAYS,maxLevel:50,id,end,fraction,timeLeft,level};
}

export function normalizeApiResponse(input) {
  return typeof normalize_api_response_json==='function'
    ?callJson(normalize_api_response_json,input)
    :normalizeApiResponseFallback(input);
}

function syncableAccountStateFallback({state={}}={}) {
  const output={...state};
  for(const key of ['me','since','lg','cy','lres','fr','bl','rp','cl','myclan'])delete output[key];
  if(output.learning?.events)output.learning={...output.learning,events:output.learning.events.slice(-300)};
  return output;
}

function shouldAdoptServerStateFallback({server={},local=null,localVersion=0}={}) {
  return !!server.data&&(!local||(server.version>localVersion&&(server.data.xp||0)>=(local.xp||0)));
}

function sanitizeGuestXpHistoryFallback({history={}}={}) {
  const out={};
  for(const [day,amount] of Object.entries(history||{})){
    if(/^\d{4}-\d{2}-\d{2}$/.test(day)&&amount>0)out[day]=Math.min(4000,Math.floor(amount));
  }
  return out;
}

function mergeConflictStateFallback({local={},serverData={}}={}) {
  return {
    ...local,
    ...serverData,
    me:local.me,
    since:local.since,
    lg:local.lg,
    cy:local.cy,
    wk:local.wk,
    fr:local.fr,
    bl:local.bl
  };
}

export function syncableAccountState(input) {
  return typeof syncable_account_state_json==='function'
    ?callJson(syncable_account_state_json,input)
    :syncableAccountStateFallback(input);
}

export function shouldAdoptServerState(input) {
  return typeof should_adopt_server_state_json==='function'
    ?callJson(should_adopt_server_state_json,input)
    :shouldAdoptServerStateFallback(input);
}

export function sanitizeGuestXpHistory(input) {
  return typeof sanitize_guest_xp_history_json==='function'
    ?callJson(sanitize_guest_xp_history_json,input)
    :sanitizeGuestXpHistoryFallback(input);
}

export function mergeConflictState(input) {
  return typeof merge_conflict_state_json==='function'
    ?callJson(merge_conflict_state_json,input)
    :mergeConflictStateFallback(input);
}

export function initializeLocalState(serialized, now) {
  const result=callJson(initialize_local_state_json, {serialized,now});
  if(result.invalidSerialized)console.warn('El estado local guardado no contiene JSON válido; se usarán los valores iniciales.');
  return result.state;
}

export function gainXp(input) {
  return callJson(gain_xp_json, input);
}

export function gainGems(input) {
  return callJson(gain_gems_json, input);
}

function lessonCountersFallback(input) {
  const state={...(input.state||{})};
  const counters={...(state.c||{})};
  const daily={...(state.dc||{})};
  const inc=(target,key,amount=1)=>{target[key]=(target[key]||0)+amount};
  const both=(key,amount=1)=>{inc(counters,key,amount);inc(daily,key,amount)};
  const practice=!!input.practice;

  both('les');
  if(practice){
    both('prac');
    if(input.hpBefore<5)inc(counters,'refill');
    if(!input.hpBefore)inc(counters,'revive');
  }else inc(counters,'path');

  if(input.perfect){
    both('perf');
    counters.ps=(counters.ps||0)+1;
    counters.bps=Math.max(counters.bps||0,counters.ps);
    if(input.ms<30000)inc(counters,'sprint');
  }else counters.ps=0;

  if(input.flash)inc(counters,'flash');
  if(!practice&&input.hp===1)inc(counters,'thread');
  if(input.muted)inc(counters,'muted');
  if(input.bonus)both('bonus',input.bonus);
  if(input.hour>=4&&input.hour<7)inc(counters,'dawn');
  if(input.hour>=23||input.hour<4)inc(counters,'night');

  state.c=counters;
  state.dc=daily;
  return {state,result:null,changed:true};
}

function lessonActivityFallback(input) {
  const state={...(input.state||{})};
  const activity={...(state.act||{}),[input.today]:1};
  const keys=Array.isArray(input.activityKeys)?[...input.activityKeys]:Object.keys(state.act||{});
  if(!keys.includes(input.today))keys.push(input.today);
  if(keys.length>60)delete activity[keys[0]];
  state.act=activity;
  const weekly={...(state.wr||{})};
  weekly[input.weekId]=Math.min(weekly[input.weekId]??99,input.rank);
  state.wr=weekly;
  return {state,result:null,changed:true};
}

function lessonCalendarFallback(input) {
  const state={...(input.state||{})};
  const counters={...(state.c||{})};
  const inc=(key,amount=1)=>{counters[key]=(counters[key]||0)+amount};
  const peak=(key,value)=>{counters[key]=Math.max(counters[key]||0,value||0)};
  if(input.newDay){
    const gap=Number(input.gapDays)||0;
    if(gap>=7)inc('back7');
    if(gap>=30)inc('back30');
    state.s=(state.s||0)+1;
    state.bs=Math.max(state.bs||0,state.s);
    state.last=input.today;
    inc('days');
    if(input.weekend)inc('wknd');
  }
  if(state.cw!==input.weekId){
    state.cw=input.weekId;
    inc('wkc');
  }
  if(state.cm!==input.monthKey){
    state.cm=input.monthKey;
    inc('mo');
  }
  peak('bd',Number(input.xt)||0);
  peak('bw',Number(input.wk)||0);
  peak('bl',Number(input.dailyLessons)||0);
  state.c=counters;
  return {state,result:null,changed:true};
}

export function trackProgress(input) {
  const result=callJson(track_progress_json,input);
  if(result.error&&input.action==='lesson_counters')return lessonCountersFallback(input);
  if(result.error&&input.action==='lesson_calendar')return lessonCalendarFallback(input);
  if(result.error&&input.action==='lesson_activity')return lessonActivityFallback(input);
  if(result.error)throw new Error(`Unknown Rust progress action: ${input.action}`);
  return result;
}

export function ensureBattlePass(input) {
  return callJson(ensure_battle_pass_json, input);
}

export function buildCoachFacts(input) {
  return callJson(coach_facts_json, input);
}

export function localStudyPlan(facts) {
  return callJson(local_study_plan_json, facts);
}

export function rolloverState(input) {
  return callJson(rollover_state_json, input);
}

export function migrateXpHistory(input) {
  return callJson(migrate_xp_history_json, input);
}

export function freshTheoryCard() {
  return callJson(fresh_theory_card_json, {});
}

export function theoryCard(exercise) {
  return callJson(theory_card_json, exercise);
}

export function reviewTheoryCard(card, grade, now) {
  return callJson(review_theory_card_json, {card, grade, now});
}

export function gradeTheorySession(input={}) {
  return callJson(grade_theory_session_json,input);
}

export function buildTheorySession(input) {
  return callJson(build_theory_session_json, input);
}

export function countTheory(input) {
  return callJson(count_theory_json, input);
}

export function selectAdaptiveExercise(input, random=Math.random) {
  const selection={...input,randomSeed:0};
  if(callJson(select_adaptive_exercise_json,selection)==null)return null;
  selection.randomSeed=random();
  return callJson(select_adaptive_exercise_json,selection);
}

export function tuneLessonExercises(input={}) {
  return callJson(tune_lesson_exercises_json,input);
}

export function matchesCodeOutput(output, expected) {
  return callJson(matches_code_output_json, {output, expected});
}

export function courseReports(input) {
  return callJson(course_reports_json, input);
}

export function courseOutline(course) {
  return callJson(course_outline_json, {course});
}

export function revisionUnit3Report(input) {
  const result = callJson(revision_unit_3_report_json, input);
  if (result?.error) throw new Error(result.error);
  return result;
}

export function arrangeExercises(items) {
  return callJson(arrange_exercises_json, items);
}

export function interleaveChallenges(items, randomSeed) {
  return callJson(interleave_challenges_json, {items, randomSeed});
}

export function prepareLessonSession(input={}) {
  return callJson(prepare_lesson_session_json,input);
}

export function dailyChallengeIds(seed, slots) {
  return callJson(daily_challenge_ids_json, {seed, slots});
}

export function dailyQuests(seed, state) {
  return callJson(daily_quests_json, {seed, state});
}

export function syncDailyQuests(input) {
  return callJson(sync_daily_quests_json, input);
}

export function claimDailyQuest(input) {
  return callJson(claim_daily_quest_json, input);
}

export function buildPracticePlan(input) {
  return callJson(build_practice_plan_json, input);
}

export function buildWeaknessPlan(input) {
  return callJson(build_weakness_plan_json, input);
}

export function rankExercises(input) {
  return callJson(rank_exercises_json, input);
}

export function scoreConfig() {
  return callJson(score_config_json, {});
}

export function renderAppShell() {
  return callJson(render_app_shell_json, {});
}

export function renderStats(input) {
  return callJson(render_stats_json, input);
}

export function renderBanner(unit) {
  return callJson(render_banner_json, unit);
}

export function renderQuests(quests) {
  return callJson(render_quests_json, {quests});
}

export function renderLeague(input) {
  return callJson(render_league_json, input);
}

export function renderLeagues(input) {
  return callJson(render_leagues_json, input);
}

export function renderLeagueGroup(input) {
  return callJson(render_league_group_json, input);
}

export function leagueGroupModel(input) {
  return callJson(league_group_model_json, input);
}

export function renderLeagueBoard(input) {
  return callJson(render_league_board_json, input);
}

export function leagueBoardModel(input) {
  return callJson(league_board_model_json, input);
}

export function renderClans(input) {
  return callJson(render_clans_json, input);
}

export function clanMemberRanking(input) {
  return callJson(clan_member_ranking_json, input);
}

export function renderClanChatShell() {
  return callJson(render_clan_chat_shell_json, {});
}

export function renderClanChatMessages(input) {
  return callJson(render_clan_chat_messages_json, input);
}

export function renderClanWar(input) {
  return callJson(render_clan_war_json, input);
}

export function renderDuel(input) {
  return callJson(render_duel_json, input);
}

export function renderOnboardingStep(input) {
  return callJson(render_onboarding_step_json, input);
}

export function renderIntroShell(input) {
  return callJson(render_intro_shell_json, input);
}

export function renderIntroDots(input) {
  return callJson(render_intro_dots_json, input);
}

export function renderLeagueResult(input) {
  return callJson(render_league_result_json, input);
}

export function renderScoreScene(input) {
  return callJson(render_score_scene_json, input);
}

export function renderScoreOverlay(input) {
  return callJson(render_score_overlay_json, input);
}

export function renderLanguagePickerShell(input) {
  return callJson(render_language_picker_shell_json, input);
}

export function renderLanguageOptions(input) {
  return callJson(render_language_options_json, input);
}

export function renderToast(input) {
  return callJson(render_toast_json, input);
}

export function renderHeaderPop(input) {
  return callJson(render_header_pop_json, input);
}

export function renderBootError(input) {
  return callJson(render_boot_error_json, input);
}

export function renderLessonSummary(input) {
  const {kind} = input ?? {};
  if (!['result','streak','quests'].includes(kind)) {
    throw new TypeError('Expected a supported lesson-summary kind');
  }
  return callJson(render_lesson_summary_json, input);
}

export function weekActivityDays(input) {
  return callJson(week_activity_days_json, input);
}

export function lessonSummaryCopy(input) {
  return callJson(lesson_summary_copy_json, input);
}

export function lessonSummarySteps(input) {
  return callJson(lesson_summary_steps_json, input);
}

export function renderExerciseWidget(input) {
  const {kind} = input ?? {};
  if (!['mc','type','order','slide'].includes(kind)) {
    throw new TypeError('Expected a supported exercise widget kind');
  }
  return callJson(render_exercise_widget_json, input);
}

export function renderCodeExercise(input) {
  return callJson(render_code_exercise_json, input);
}

export function renderSlideGraph(input) {
  return callJson(render_slide_graph_json, input);
}

export function renderXpChart(input) {
  return callJson(render_xp_chart_json, input);
}

export function renderXpPanel(input) {
  return callJson(render_xp_panel_json, input);
}

export function renderLeagueBadge(input) {
  const result=callJson(render_league_badge_json,input);
  if(typeof result!=='string')throw new Error(result?.error||'No se pudo generar la insignia.');
  return result;
}

export function renderDifficultyFace(input) {
  const result=callJson(render_difficulty_face_json,input);
  if(typeof result!=='string')throw new Error(result?.error||'No se pudo generar la cara del logro.');
  return result;
}

export function socialUi(input) {
  return callJson(social_ui_json,input);
}

export function isoHelpers(input) {
  return callJson(iso_helpers_json,input);
}

export function gameSpriteDraw(input) {
  const result=callJson(game_sprite_draw_json,input);
  if(!Array.isArray(result))throw new Error('Rust returned invalid sprite commands.');
  return result;
}

export function introDraw(input) {
  const result=callJson(intro_draw_json,input);
  if(!Array.isArray(result))throw new Error('Rust returned invalid intro drawing commands.');
  return result;
}

export function introGeometryPlot(input) {
  const result=callJson(intro_geometry_plot_json,input);
  if(!Array.isArray(result))throw new Error('Rust returned invalid intro geometry points.');
  return result;
}

export function pixelDraw(input) {
  return callJson(pixel_draw_json,input);
}

export function gameTimers(input) {
  return callJson(game_timers_json,input);
}

export function renderGameStage(input) {
  return callJson(render_game_stage_json, input);
}

export function renderGameControls(input) {
  return callJson(render_game_controls_json, input);
}

export function gameFxBurst(input) {
  return callJson(game_fx_burst_json, input);
}

export function gameFxStep(particles, dt) {
  return callJson(game_fx_step_json, {particles, dt});
}

export function advanceRunState(input) {
  return callJson(advance_run_state_json, input);
}

export function resolveRunAnswer(input) {
  return callJson(resolve_run_answer_json, input);
}

export function advanceBossHero(input) {
  return callJson(advance_boss_hero_json, input);
}

export function advanceBossAi(input) {
  return callJson(advance_boss_ai_json, input);
}

export function advanceBossCombat(input) {
  return callJson(advance_boss_combat_json, input);
}

export function stunBossHero(input) {
  return callJson(stun_boss_hero_json, input);
}

export function advanceBossFinish(input) {
  return callJson(advance_boss_finish_json, input);
}

export function resolveBossAnswer(input) {
  return callJson(resolve_boss_answer_json, input);
}

export function resumeBossRound(input) {
  return callJson(resume_boss_round_json, input);
}

export function beginBossDeath(input) {
  return callJson(begin_boss_death_json, input);
}

export function finishBossWin(input) {
  return callJson(finish_boss_win_json, input);
}

export function personSprite(input) {
  return callJson(person_sprite_json, input);
}

export function skyGradient(start, end, steps) {
  const result=callJson(sky_gradient_json,{start,end,steps});
  if(!Array.isArray(result))throw new Error(result.error||'No se pudo generar el gradiente del cielo.');
  return result;
}

export function spriteEnemyBox(kind, scale=1) {
  const result=callJson(sprite_enemy_box_json,{kind,k:scale});
  if(result.error)throw new Error(result.error);
  return result;
}

export function renderWorldTalkShell() {
  return callJson(render_world_talk_shell_json, {});
}

export function tutorPrompt(input) {
  return callJson(tutor_prompt_json, input);
}

export function tutorErrorMessage(input) {
  return callJson(tutor_error_message_json, input);
}

export function renderGameQuestionPanel(input) {
  return callJson(render_game_question_panel_json, input);
}

export function renderGameFeedbackPanel(input) {
  return callJson(render_game_feedback_panel_json, input);
}

export function renderGate(input) {
  return callJson(render_gate_json, input);
}

export function renderLanding(input) {
  return callJson(render_landing_json, input);
}

export function renderLandingGoogle(input) {
  return callJson(render_landing_google_json, input);
}

export function renderPlayer(input) {
  return callJson(render_player_json, input);
}

export function renderProfile(input) {
  return callJson(render_profile_json, input);
}

export function profileDefaults(input={}) {
  return callJson(profile_defaults_json, input);
}

export function profileAvatar(input) {
  return callJson(profile_avatar_json, input);
}

export function profileAvatarPayload(input) {
  return callJson(profile_avatar_payload_json, input);
}

export function normalizeProfileSave(input) {
  return callJson(normalize_profile_save_json, input);
}

export function profileStatistics(input) {
  return callJson(profile_statistics_json, input);
}

export function renderProfilePeople(input) {
  return callJson(render_profile_people_json, input);
}

export function renderProfileEditor(input) {
  return callJson(render_profile_editor_json, input);
}

export function renderShop(input) {
  return callJson(render_shop_json, input);
}

export function renderPathPop(input) {
  return callJson(render_path_pop_json, input);
}

export function renderPathSkip(input) {
  return callJson(render_path_skip_json, input);
}

export function renderQuizQuestion(input) {
  return callJson(render_quiz_question_json, input);
}

export function renderQuizFeedback(input) {
  return callJson(render_quiz_feedback_json, input);
}

export function renderQuizFinish(input) {
  return callJson(render_quiz_finish_json, input);
}

export function renderTheoryCard(input) {
  return callJson(render_theory_card_json, input);
}

export function renderTheoryEnd(input) {
  return callJson(render_theory_end_json, input);
}

export function renderSkipIntro(input) {
  return callJson(render_skip_intro_json, input);
}

export function renderPathUnit(unit) {
  return callJson(render_path_unit_json, unit);
}

export function pathStageView(input) {
  return callJson(path_stage_view_json, input);
}

export function pathNodeStatus(input) {
  return callJson(path_node_status_json, input);
}

export function renderNextStage(input) {
  return callJson(render_next_stage_json, input);
}

export function renderPreviousStage(stage) {
  return callJson(render_previous_stage_json, {stage});
}

export function practiceHomeModel(input={}) {
  return callJson(practice_home_model_json,input);
}

export function renderPracticeHome(input) {
  return callJson(render_practice_home_json, input);
}

export function renderChallenges(input) {
  return callJson(render_challenges_json, input);
}

export function renderAchievementsShell(input) {
  return callJson(render_achievements_shell_json, input);
}

export function renderAchievementResults(input) {
  return callJson(render_achievement_results_json, input);
}

export function renderSettings(input) {
  return callJson(render_settings_json, input);
}

export function renderGuide(input) {
  return callJson(render_guide_json, input);
}

export function renderGuideBody(input) {
  return callJson(render_guide_body_json, input);
}

export function filterGuideContent(input) {
  return callJson(filter_guide_content_json, input);
}

export function scoreCost(level) {
  return callJson(score_cost_json, {level});
}

export function scoreLevel(score) {
  return callJson(score_level_json, {score});
}

export function updateScore(score, amount) {
  return callJson(update_score_json, {score, amount});
}

export function scoreMyCourses(input={}) {
  return callJson(my_courses_json, input);
}

export function migrateCourseState(input={}) {
  return callJson(migrate_course_state_json,input);
}

export function composeCurriculum(input={}) {
  const result=callJson(compose_curriculum_json,input);
  if(result.missingModules?.length)throw new Error(`Módulo curricular inexistente: ${result.missingModules.join(', ')}`);
  return result;
}

// Return null until CI rebuilds the checked-in WASM with the new exports.
export function rustNonRevealingHint(input) {
  if(typeof non_revealing_hint_json!=='function')return null;
  return callJson(non_revealing_hint_json,input);
}

export function rustHintDoesNotExposeExplanation(input) {
  if(typeof hint_does_not_expose_explanation_json!=='function')return null;
  return callJson(hint_does_not_expose_explanation_json,input);
}

export function settleLesson(input={}) {
  if(typeof settle_lesson_json==='function')return callJson(settle_lesson_json,input);
  const state=input.state||{};
  const boss=!!input.boss,practice=!!input.practice,perfect=!!input.perfect;
  const earnedXp=Math.max(0,Number(input.gain)||0)+(boss?20:0);
  const multiplied=earnedXp*(input.multiplier?2:1);
  const xp=gainXp({
    state:{xp:state.xp,wk:state.wk,xt:state.xt,xh:state.xh||{}},
    amount:multiplied,day:input.day
  });
  const totalGems=5+(boss?10:0);
  const gems=gainGems({state:{g:state.g,c:state.c||{}},amount:totalGems});
  const patch={...xp,g:gems.g,c:{...(state.c||{}),gem:gems.gem}};
  let score=null;
  if(practice){
    patch.hp=Math.min(Number(input.maxHp)||5,(Number(state.hp)||0)+1);
  }else{
    patch.ls=1;
    patch.pl={...(state.pl||{}),[String(input.lessonId)]:1};
    const current=Number(state.sc?.[input.courseId])||0;
    const updated=updateScore(current,Number(input.lessonScore)||10);
    patch.sc={...(state.sc||{}),[input.courseId]:updated.score};
    score={before:updated.before,after:updated.after,value:updated.score};
  }
  if(perfect)patch.pf=1;
  return {patch,earnedXp:multiplied,totalGems,score};
}

export function evaluateSkipLog(input={}) {
  if(typeof evaluate_skip_log_json==='function')return callJson(evaluate_skip_log_json,input);
  const log=Array.isArray(input.log)?input.log:[];
  const total=Math.max(0,Number(input.total)||0);
  const maxWrong=Math.max(0,Number(input.maxWrong)||0);
  const wrong=log.filter(entry=>!entry?.ok).length;
  const withinLimit=wrong<=maxWrong;
  return {
    answered:log.length,total,wrong,correct:log.length-wrong,
    canContinue:log.length<total&&withinLimit,
    passed:log.length===total&&withinLimit
  };
}

export function markLessonsDone(input={}) {
  if(typeof mark_lessons_done_json==='function')return callJson(mark_lessons_done_json,input);
  const pl={...(input.state?.pl||{})};
  let completed=0;
  for(const id of input.lessonIds||[]){
    const key=String(id);
    if(!pl[key]){pl[key]=1;completed++}
  }
  const updated=updateScore(input.score||0,(Number(input.lessonScore)||10)*completed);
  return {pl,score:updated.score,before:updated.before,after:updated.after,completed};
}

export function pickQuestions(questions, limit, randomSeed=Math.random()) {
  return callJson(pick_questions_json, {questions, limit, randomSeed});
}

export function practiceHeartSet(input={}) {
  return callJson(practice_heart_set_json, input);
}

export function createPlacementPlan(pools, limit=2, randomSeed=Math.random()) {
  return callJson(create_placement_plan_json, {pools,limit,randomSeed});
}

export function placementProgress(input={}) {
  return callJson(placement_progress_json, input);
}

export function placementSummary(input={}) {
  return callJson(placement_summary_json, input);
}

export function sectionSkipPlan(pools, randomSeed=Math.random()) {
  return callJson(section_skip_plan_json, {pools, randomSeed});
}

export function sectionSkipProgressPlan(input={}) {
  return callJson(section_skip_progress_plan_json, input);
}

export function duelExpression(input) {
  return callJson(duel_expression_json, input);
}

export function checkDuelProblem(input) {
  return duelExpression({operation:'check_problem',...input});
}

function duelProgramMetadata() {
  const result=duelExpression({operation:'catalog'});
  if(!result.ok)throw new Error(result.message||'No se pudo cargar el catálogo de duelos.');
  return result.programs;
}

export function duelCatalog() {
  return duelProgramMetadata().map(({id,name,badge,tiers})=>({
    id,name,badge,
    tiers:tiers.map(({tier,label,seconds})=>({tier,label,seconds}))
  }));
}

export function isDuelCourse(courseId) {
  const result=duelExpression({operation:'is_course',courseId});
  if(!result.ok)throw new Error(result.message||'No se pudo validar el programa de duelo.');
  return result.value;
}

export const DUEL_TIERS=duelCatalog()[0].tiers.map(({tier})=>tier);

export function makeDuelProblem(courseId,tier,seed,index) {
  const seedText=String(seed);
  const input={courseId,tier,seed:seedText,index};
  const generated=duelExpression({operation:'make_problem',...input});
  if(!generated.ok)throw new Error(generated.message||'No se pudo generar el problema de duelo.');
  const problem=generated.value;
  return {
    ...problem,
    check:answer=>{
      const checked=checkDuelProblem({
        courseId:input.courseId,
        tier:input.tier,
        seed:seedText,
        index,
        answer:String(answer??'').slice(0,200)
      });
      if(checked.ok)return {ok:checked.value};
      if(checked.invalid!==undefined)return {ok:false,invalid:checked.invalid};
      throw new Error(checked.message||'No se pudo calificar el problema de duelo.');
    }
  };
}

export function publicDuelProblem(problem) {
  return {
    id:problem.id,
    index:problem.index,
    prompt:problem.prompt,
    hint:problem.hint,
    kind:problem.kind,
    timeLimitSec:problem.timeLimitSec
  };
}

export function previewDuelExpression(source) {
  return duelExpression({operation:'preview',source:String(source??'')});
}

function callJson(fn, value) {
  const input = encoder.encode(JSON.stringify(value));
  const inputPointer = alloc(input.length);
  new Uint8Array(memory.buffer, inputPointer, input.length).set(input);

  let packed;
  try {
    packed = fn(inputPointer, input.length);
  } finally {
    dealloc(inputPointer, input.length);
  }

  const outputPointer = Number(packed & 0xffff_ffffn);
  const outputLength = Number(packed >> 32n);
  let output;
  try {
    output = new Uint8Array(memory.buffer, outputPointer, outputLength).slice();
  } finally {
    dealloc(outputPointer, outputLength);
  }
  return JSON.parse(decoder.decode(output));
}
