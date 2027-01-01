import test from 'node:test';
import assert from 'node:assert/strict';
import {
  renderAppShell,renderBanner,renderLeague,renderNextStage,renderPathPop,
  renderPathSkip,renderPathUnit,pathStageView,renderPracticeHome,renderPreviousStage,
  leagueCatalog,leagueStanding,leagueResultPresentation,monthlyChallengesCatalog,
  renderAchievementsShell,renderAchievementResults,renderChallenges,
  renderQuests,renderStats,renderSettings,renderGuide,renderGuideBody,
  renderProfile,profileDefaults,profileAvatar,profileAvatarPayload,normalizeProfileSave,
  profileStatistics,renderProfilePeople,renderProfileEditor,renderShop,
  renderLeagues,renderLeagueGroup,renderLeagueBoard,renderClans,
  renderClanChatShell,renderClanChatMessages,renderClanWar,
  renderGate,renderLanding,renderLandingGoogle,renderPlayer,
  renderQuizQuestion,renderQuizFeedback,renderQuizFinish,
  renderTheoryCard,renderTheoryEnd,renderSkipIntro,renderDuel,
  renderOnboardingStep,renderIntroShell,renderIntroDots,renderLeagueResult,
  renderScoreScene,renderScoreOverlay,renderLanguagePickerShell,renderLanguageOptions,
  renderToast,renderHeaderPop,renderBootError,renderLessonSummary,
  renderExerciseWidget,renderCodeExercise,renderSlideGraph,
  renderGameStage,renderGameControls,renderWorldTalkShell,
  renderGameQuestionPanel,renderGameFeedbackPanel,tutorPrompt,tutorErrorMessage,
  filterGuideContent,secretGemReward,secretDiscovery
} from './src/wasm/client-logic.js';
import {COUNTRIES,countryOf,flag} from './src/data/countries.js';
import {CAT,SELL,item,reward} from './src/data/shop.js';

test('Rust owns the country catalog, lookup fallback, and flag generation',()=>{
  assert.equal(COUNTRIES.length,26);
  assert.deepEqual(COUNTRIES[0],{code:'MX',name:'México',g:'es',w:22});
  assert.deepEqual(countryOf('BR'),{code:'BR',name:'Brasil',g:'pt',w:8});
  assert.deepEqual(countryOf('unknown'),COUNTRIES[0]);
  assert.equal(flag('MX'),'🇲🇽');
  assert.equal(flag('GB'),'🇬🇧');
});

test('Rust owns league thresholds and monthly challenge presentation catalogs',()=>{
  const leagues=leagueCatalog();
  assert.equal(leagues.length,17);
  assert.deepEqual(leagues[0],{
    name:'Papel',min:0,emblem:'sheet',
    pal:{a:'#f4efe0',b:'#d9d2bd',c:'#a89f86',d:'#7d7660',e:'#ffffff'}
  });
  assert.equal(leagues.at(-1).name,'Antimateria');
  const standing=leagueStanding({xp:200});
  assert.equal(standing.lv,5);
  assert.equal(standing.i,1);
  assert.equal(standing.div,'I');
  assert.equal(leagueStanding({xp:25000}).next,undefined);
  const result=leagueResultPresentation({kind:'down',to:10,rank:18,missed:true});
  assert.equal(result.title,'Descendiste');
  assert.equal(result.text,'Quedaste en el puesto 18 y pasaste ciclos sin estudiar. Ahora estás en Cuero II. ¡Recupérala este ciclo!');
  const challenges=monthlyChallengesCatalog();
  assert.equal(challenges.months.length,12);
  assert.equal(challenges.months[0],'enero');
  assert.deepEqual(challenges.art[11],['#c0392b','🎄']);
});

test('Rust owns shop data, lookup, and battle-pass reward rules',()=>{
  assert.equal(CAT.length,22);
  assert.equal(SELL.length,16);
  assert.equal(item('p_halo').pass,true);
  assert.equal(item('missing'),undefined);
  assert.deepEqual(reward(5,true),{t:'skin',id:'p_halo'});
  assert.deepEqual(reward(6,true),{t:'gem',n:40});
  assert.deepEqual(reward(7,true),{t:'prot'});
  assert.deepEqual(reward(4,false),{t:'hp'});
  assert.deepEqual(reward(10,false),{t:'prot'});
});

test('Rust decides first-time discovery rewards for world secrets',()=>{
  assert.equal(secretGemReward(),5);
  const eligible=secretDiscovery({
    landmark:{kind:'egg',talk:{n:'La respuesta'}},eggs:{another:123}
  });
  assert.deepEqual(eligible,{eligible:true,found:false,count:1,gems:5});
  assert.deepEqual(secretDiscovery({
    landmark:{kind:'egg',talk:{n:'La respuesta'}},eggs:{'La respuesta':123}
  }),{eligible:false,found:true,count:1,gems:5});
  assert.equal(secretDiscovery({landmark:{kind:'tree',talk:{n:'No secreto'}}}).eligible,false);
  assert.equal(secretDiscovery({landmark:{kind:'egg',talk:{n:''}}}).eligible,false);
});

test('Rust renders the full application shell and all JavaScript mount points',()=>{
  const shell=renderAppShell();
  for(const id of [
    'app','view-learn','view-practice','view-leagues','view-challenges',
    'view-achievements','view-profile','view-clans','view-player',
    'view-shop','view-settings','view-guide','lesson','tutor','toasts','done'
  ])assert.match(shell,new RegExp(`id="${id}"`));
  assert.match(shell,/<nav>/);
  assert.match(shell,/<main id="main">/);
  assert.match(shell,/<aside>/);
});

test('Rust renders banner and sidebar templates with safely escaped content',()=>{
  const banner=renderBanner({etapa:1,n:2,section:3,title:'<script>bad()</script>',id:'x"&'});
  assert.match(banner,/&lt;script&gt;bad\(\)&lt;\/script&gt;/);
  assert.match(banner,/data-guide="x&quot;&amp;"/);

  const stats=renderStats({badge:'<img>',level:3,streak:1,gems:20,hp:4,infinite:false});
  assert.match(stats,/&lt;img&gt;/);
  assert.match(stats,/aria-label="Vidas"/);

  const quests=renderQuests([{icon:'✨',text:'<b>unsafe</b>',done:true,v:1,n:2}]);
  assert.match(quests,/&lt;b&gt;unsafe&lt;\/b&gt; ✓/);
  assert.match(quests,/width:50%/);
  assert.match(quests,/background:var\(--g\)/);

  const league=renderLeague({
    badgeHtml:'<svg aria-hidden="true"></svg>',
    league:'Bronce',
    division:'II',
    from:4,
    rows:[{id:'p"&',n:'<b>jugador</b>',xp:12,me:true}]
  });
  assert.match(league,/<svg aria-hidden="true"><\/svg>/);
  assert.match(league,/data-player="p&quot;&amp;"/);
  assert.match(league,/&lt;b&gt;jugador&lt;\/b&gt;/);
  assert.match(league,/<span>#5<\/span>/);
  assert.match(league,/lrb me/);

  const pop=renderPathPop({
    locked:false,title:'Tema <avanzado>',id:'n',introNode:false,
    introUnseen:true,boss:false,real:false,hasLessons:true,
    completedCount:1,lessonCount:3,exerciseCount:4,done:false
  });
  assert.match(pop,/Cinemática introductoria · historia y conceptos/);
  assert.match(pop,/EMPEZAR \+70 EXP/);
  assert.match(renderPathSkip({n:2,section:3}),/aria-label="Saltar a la Unidad 2, Sección 3 con una prueba"/);
  assert.match(renderNextStage({isOpen:true,name:'Etapa 2',about:'Resumen'}),/IR A LA ETAPA 2/);
  assert.equal(renderPreviousStage(1),'<button class="prevstage">← Etapa 1</button>');
  const unit=renderPathUnit({place:'Lugar',hero:'Héroe',note:'Nota',nodes:[{},{}]});
  assert.match(unit,/<div class="mark"><b>Lugar · Héroe<\/b><small>Nota<\/small><\/div>/);
  assert.equal((unit.match(/class="nw"/g)||[]).length,2);
  assert.match(unit,/margin-left:-90px/);
});

test('Rust chooses accessible learning stages from completed and started lessons',()=>{
  const units=[
    {id:'u1',etapa:1,nodes:[{lessons:['a','b']}]},
    {id:'u2',etapa:2,nodes:[{lessonId:'c'}]},
    {id:'u3',etapa:3,nodes:[{lessonId:'d'}]}
  ];
  const started=pathStageView({units,progress:{a:true,d:true},picked:2});
  assert.equal(started.etapa,3);
  assert.equal(started.prev,2);
  assert.deepEqual(started.shown.map(unit=>unit.id),['u3']);
  assert.equal(started.next,null);

  const completed=pathStageView({units,progress:{a:true,b:true},picked:2});
  assert.equal(completed.etapa,2);
  assert.equal(completed.prev,1);
  assert.equal(completed.next.id,'u3');
  assert.equal(completed.nextOpen,false);
});

test('Rust renders quiz, theory, and section-skip templates with escaped learner content',()=>{
  const question=renderQuizQuestion({
    total:8,done:3,title:'<Quiz>',question:'¿Qué es <x>?',bullHtml:'<svg class="bull"></svg>'
  });
  assert.match(question,/width:38%/);
  assert.match(question,/&lt;Quiz&gt;/);
  assert.match(question,/¿Qué es &lt;x&gt;\?/);
  assert.match(question,/<svg class="bull"><\/svg>/);

  const feedback=renderQuizFeedback({correct:false,why:'<script>no</script>'});
  assert.match(feedback,/Incorrecto/);
  assert.match(feedback,/&lt;script&gt;no&lt;\/script&gt;/);
  assert.match(renderQuizFinish({bullHtml:'<svg></svg>'}),/<div class="qzend">/);

  const theory=renderTheoryCard({
    total:4,done:1,shown:true,question:'<Pregunta>',answer:'<respuesta>',why:'Explicación',
    grades:[{g:1,label:'Otra vez',hint:'<1 min'}]
  });
  assert.match(theory,/aria-valuenow="1"/);
  assert.match(theory,/&lt;Pregunta&gt;/);
  assert.match(theory,/&lt;respuesta&gt;/);
  assert.match(theory,/data-g="1"/);
  assert.match(theory,/&lt;1 min/);
  assert.match(renderTheoryEnd({total:1,repeated:1}),/Repasaste 1 tarjeta\. 1 volverán pronto\./);

  const skip=renderSkipIntro({
    bullHtml:'<svg></svg>',name:'Unidad <dos>',total:4,maxWrong:2
  });
  assert.match(skip,/saltar a la Unidad &lt;dos&gt;/);
  assert.match(skip,/4 preguntas sobre lo que te saltarás · máximo 2 errores/);
  assert.match(renderSkipIntro({name:'Unidad',total:0,maxWrong:0}),/puedes saltar directo/);
});

test('Rust renders duel lobby and round states with escaped API-controlled content',()=>{
  assert.match(renderDuel({view:'loading'}),/Cargando duelos/);
  assert.match(renderDuel({view:'error',message:'<offline>'}),/&lt;offline&gt;/);

  const lobby=renderDuel({
    current:{
      incoming:[{id:'invite"&',from:'<Rival>',courseId:'math',tier:2}],
      queue:null
    },
    programs:[{
      id:'math',name:'<Matemáticas>',badge:'📘',
      tiers:[{tier:1,label:'Fundamentos'},{tier:2,label:'<Medio>'}]
    }],
    programId:'math',tier:2,message:'<error>',pick:true,
    friends:[{id:'friend"&',name:'<Amiga>',initial:'<',avatarColor:180}],
    history:{wins:1,losses:0,draws:0,recent:[{result:'win',opponent:'<Rival>',you:2,them:1}]}
  });
  assert.match(lobby,/data-id="invite&quot;&amp;"/);
  assert.match(lobby,/<b>&lt;Rival&gt;<\/b> te reta · &lt;Matemáticas&gt; · Medio/);
  assert.match(lobby,/&lt;Medio&gt;/);
  assert.match(lobby,/&lt;error&gt;/);
  assert.match(lobby,/data-a="challenge" data-id="friend&quot;&amp;"/);
  assert.match(lobby,/&lt;Amiga&gt;/);
  assert.match(lobby,/TUS ÚLTIMOS DUELOS · 1G 0P 0E/);

  const active=renderDuel({
    programs:[{id:'math',name:'Matemáticas'}],programId:'math',
    serverNow:1000,message:'<incorrecto>',
    duel:{
      id:'duel"&',state:'active',phase:'play',courseId:'math',tier:1,round:2,
      rounds:{base:3,history:[]},you:{score:1},opponent:{name:'<Rival>',score:0},
      lockedUntil:2000,endsAt:5000,attemptsLeft:2,
      problem:{kind:'number',prompt:'<x> + 1',hint:'<Pista>'}
    }
  });
  assert.match(active,/data-a="forfeit" data-id="duel&quot;&amp;"/);
  assert.match(active,/&lt;Rival&gt;/);
  assert.match(active,/&lt;x&gt; \+ 1/);
  assert.match(active,/inputmode="decimal"/);
  assert.match(active,/ESPERA…/);
  assert.match(active,/&lt;incorrecto&gt;/);

  const result=renderDuel({
    programs:[],serverNow:0,
    duel:{
      id:'done',state:'completed',result:'win',courseId:'math',tier:3,round:4,
      rounds:{base:3,history:[{n:1,winner:'you',ms:1234},{n:2,winner:'opponent',ms:2500}]},
      you:{score:2},opponent:{name:'Rival',score:1}
    }
  });
  assert.match(result,/¡Ganaste el duelo!/);
  assert.match(result,/tú 1\.2 s/);
  assert.match(result,/Rival 2\.5 s/);
  assert.match(result,/data-a="again"/);
});

test('Rust renders onboarding, intro, league-result, and score templates safely',()=>{
  const onboarding=renderOnboardingStep({
    index:2,steps:9,big:false,say:'<Hola>',bullHtml:'<svg></svg>',
    grid:true,rich:true,canContinue:false,
    options:[
      {text:'<opción>',description:'<detalle>',iconHtml:'🎯',selected:true},
      {text:'Medir nivel',iconBars:2}
    ],
    info:[{icon:'🧠',title:'Aprende',description:'Con historias'}],
    notification:true,notificationState:'yes'
  });
  assert.match(onboarding,/width:25%/);
  assert.match(onboarding,/&lt;Hola&gt;/);
  assert.match(onboarding,/class="onbp sel rich"/);
  assert.match(onboarding,/&lt;opción&gt;/);
  assert.match(onboarding,/&lt;detalle&gt;/);
  assert.match(onboarding,/class="sig"/);
  assert.match(onboarding,/✓ ACTIVADOS/);
  assert.match(onboarding,/<button class="big" disabled>CONTINUAR/);

  const intro=renderIntroShell({width:320,height:180});
  assert.match(intro,/<canvas width="320" height="180"/);
  assert.equal(renderIntroDots({count:3,index:1}),'<i class="on"></i><i class="on"></i><i class=""></i>');

  const league=renderLeagueResult({
    bullHtml:'<svg class="bull"></svg>',badgeHtml:'<svg class="badge"></svg>',
    title:'<Ascenso>',text:'Puesto <1>'
  });
  assert.match(league,/<svg class="bull"><\/svg>/);
  assert.match(league,/<svg class="badge"><\/svg>/);
  assert.match(league,/&lt;Ascenso&gt;/);
  assert.match(league,/Puesto &lt;1&gt;/);

  const score=renderScoreScene({
    from:10,to:30,badge:'📘',title:'<Score>',
    up:true,previousLevel:1,level:2,need:50,into:20,previousPct:30,pct:60,
    bullHtml:'<svg></svg>'
  });
  assert.match(score,/data-sc='\{&quot;f&quot;:10,&quot;t&quot;:30\}'/);
  assert.match(score,/&lt;Score&gt;/);
  assert.match(score,/¡Nivel 2!/);
  assert.match(score,/faltan 30 para el siguiente/);
  assert.match(score,/width:30%/);
  assert.match(renderScoreOverlay({sceneHtml:'<div class="scene"></div>'}),/<div class="ovc wide"><div class="scene"><\/div>/);
});

test('Rust renders language picker, toast, header popovers, and boot-error shells safely',()=>{
  const picker=renderLanguagePickerShell({
    label:'<Español>',code:'ES',placeholder:'Buscar <idioma>',id:'picker"&',count:'7,910'
  });
  assert.match(picker,/&lt;Español&gt;/);
  assert.match(picker,/placeholder="Buscar &lt;idioma&gt;"/);
  assert.match(picker,/id="picker&quot;&amp;-results"/);
  assert.match(picker,/7,910 registros ISO 639-3/);
  const options=renderLanguageOptions({
    selectedCode:'es',items:[
      {code:'es',name:'Spanish <name>',label:'Español'},
      {code:'en',name:'English',label:'English'}
    ]
  });
  assert.match(options,/class="lp-option selected"/);
  assert.match(options,/aria-selected="true"/);
  assert.match(options,/title="Spanish &lt;name&gt;"/);
  assert.match(options,/data-lang="en"/);
  assert.match(renderLanguageOptions({items:[]}),/No se encontraron idiomas/);

  const toast=renderToast({
    iconHtml:'<svg></svg>',kicker:'<Kicker>',title:'<Title>',text:'<Text>'
  });
  assert.match(toast,/<svg><\/svg>/);
  assert.match(toast,/&lt;Kicker&gt;/);
  assert.match(toast,/&lt;Title&gt;/);
  assert.match(toast,/&lt;Text&gt;/);

  const courses=renderHeaderPop({
    kind:'course',
    courses:[{id:'m"&',name:'<Math>',badge:'📘',level:'Base',statusLabel:'Disponible',scoreLevel:3,selected:true}],
    upcoming:[{name:'<Physics>',badge:'🧲',level:'Próximamente'}]
  });
  assert.match(courses,/data-course="m&quot;&amp;"/);
  assert.match(courses,/&lt;Math&gt;/);
  assert.match(courses,/Nivel 3/);
  assert.match(courses,/&lt;Physics&gt;/);

  const streak=renderHeaderPop({
    kind:'streak',streak:1,todayDone:true,protectors:2,bestStreak:9,
    days:[{label:'L',on:true,now:true},{label:'Ma',on:false,now:false}]
  });
  assert.match(streak,/1 día de racha/);
  assert.match(streak,/¡Hoy ya cumpliste!/);
  assert.match(streak,/class="on now"/);
  assert.match(streak,/2<\/b> protectores/);
  assert.match(renderHeaderPop({kind:'gems',gems:42}),/Tienes 42 gemas/);

  const hp=renderHeaderPop({
    kind:'hp',hp:2,maxHp:5,infinite:false,full:false,timeLeft:'<2 h>',
    price:10,canBuy:false
  });
  assert.match(hp,/&lt;2 h&gt;/);
  assert.match(hp,/data-hp disabled/);
  assert.equal((hp.match(/class="e"/g)||[]).length,3);
  assert.match(renderHeaderPop({kind:'hp',hp:5,maxHp:5,full:true}),/¡Tienes todas tus vidas!/);

  assert.match(renderBootError({kind:'error'}),/id="boot-error-detail"/);
  assert.match(renderBootError({kind:'offline'}),/id="boot-retry"/);
});

test('Rust renders lesson-summary and all exercise-widget shells safely',()=>{
  const result=renderLessonSummary({
    kind:'result',mascotHtml:'<svg class="bull"></svg>',
    avatarHtml:'<svg class="avatar"></svg>',title:'<Finished>',
    message:'<message>',metrics:[{color:'#ffc800',label:'EXP',value:'⚡ 15'}]
  });
  assert.match(result,/<svg class="bull"><\/svg>/);
  assert.match(result,/<svg class="avatar"><\/svg>/);
  assert.match(result,/&lt;Finished&gt;/);
  assert.match(result,/&lt;message&gt;/);
  assert.match(result,/style="--c:#ffc800"/);

  const streak=renderLessonSummary({
    kind:'streak',streak:1,mascotHtml:'<svg></svg>',
    days:[{label:'L',on:true,now:true},{label:'Ma',on:false,now:false}]
  });
  assert.match(streak,/¡Tu racha de 1 día empieza hoy!/);
  assert.match(streak,/class="wk7 wkbig"><div class="on now"/);
  assert.match(streak,/Tip: ¡practica mañana/);
  const quests=renderLessonSummary({
    kind:'quests',quests:[{
      icon:'🎯',text:'<daily>',done:true,percent:50,shown:1,total:2,
      chestHtml:'<svg class="chest"></svg>'
    }]
  });
  assert.match(quests,/class="qr ok"/);
  assert.match(quests,/&lt;daily&gt;/);
  assert.match(quests,/data-w="50"/);
  assert.match(quests,/<svg class="chest"><\/svg>/);

  assert.match(renderExerciseWidget({
    kind:'mc',options:[{text:'<choice>',translated:true},{text:'Second'}]
  }),/data-no-translate="true">&lt;choice&gt;/);
  assert.match(renderExerciseWidget({kind:'type',placeholder:'<hint>'}),/placeholder="Clic para escribir · &lt;hint&gt;"/);
  assert.equal(renderExerciseWidget({kind:'order'}),'<div class="slot"></div><div class="chips"></div>');
  assert.match(renderExerciseWidget({kind:'slide'}),/aria-label="Gráfica de x al cuadrado con recta tangente"/);

  const code=renderCodeExercise({
    hasCases:true,languages:[{id:'js"&',name:'JavaScript <modern>'}]
  });
  assert.match(code,/value="js&quot;&amp;"/);
  assert.match(code,/JavaScript &lt;modern&gt;/);
  assert.match(code,/class="term"/);
  assert.match(code,/aria-label="Editor de código"/);
  assert.doesNotMatch(renderCodeExercise({hasCases:false}),/class="term"/);
  const graph=renderSlideGraph({x:1.5});
  assert.match(graph,/<path d="M10 190\.0H310M160\.0 5V195"/);
  assert.match(graph,/circle cx="235\.0" cy="145\.0"/);
  assert.doesNotMatch(graph,/NaN|Infinity/);
});

test('Rust renders adventure-game and world-dialog shells with escaped controls',()=>{
  const run=renderGameStage({width:192,height:108,boss:false});
  assert.match(run,/<canvas width="192" height="108"/);
  assert.doesNotMatch(run,/class="bhud"/);
  assert.match(renderGameStage({width:192,height:108,boss:true}),/class="bhud"/);
  const runControls=renderGameControls({kind:'run'});
  assert.match(runControls,/data-k="r"/);
  assert.match(runControls,/data-a="jump"/);
  assert.doesNotMatch(runControls,/data-a="atk"/);
  const bossControls=renderGameControls({
    kind:'boss',meleeName:'<Sword>',rangedName:'Bow & Arrow'
  });
  assert.match(bossControls,/&lt;Sword&gt;/);
  assert.match(bossControls,/Bow &amp; Arrow/);
  assert.match(bossControls,/data-a="atk"/);
  assert.equal(renderWorldTalkShell(),'<b></b><p></p><i class="nx">▼</i>');
});

test('Rust renders translated adventure question and feedback panels safely',()=>{
  const question=renderGameQuestionPanel({
    challenge:'<challenge>',challengeKind:'deep',challengeTranslated:true,
    name:'<wolf>',nameTranslated:true,question:'<ask>',questionTranslated:true,
    button:'Go &',buttonTranslated:true,showSkip:true,
    skipTitle:'title " <',skipLabel:'skip &',skipTranslated:true
  });
  assert.match(question,/class="rchallenge deep" data-no-translate="true">&lt;challenge&gt;/);
  assert.match(question,/class="rwho" data-no-translate="true">&lt;wolf&gt;/);
  assert.match(question,/class="rq" data-no-translate="true">&lt;ask&gt;/);
  assert.match(question,/class="big rgo" data-no-translate="true" disabled>Go &amp;<\/button>/);
  assert.match(question,/title="title &quot; &lt;" data-no-translate="true">skip &amp;<\/button>/);
  assert.match(question,/<div class="rbox"><\/div>/);

  const feedback=renderGameFeedbackPanel({
    good:false,title:'<wrong>',titleTranslated:true,text:'Check & try',
    button:'Again',buttonTranslated:true
  });
  assert.match(feedback,/class="rfb no"/);
  assert.match(feedback,/<b data-no-translate="true">&lt;wrong&gt;<\/b>/);
  assert.match(feedback,/<p>Check &amp; try<\/p>/);
  assert.match(feedback,/<button class="big" data-no-translate="true" disabled>Again<\/button>/);
});

test('Rust builds the tutor guidance prompt and maps tutor errors',()=>{
  const prompt=tutorPrompt({
    language:'Español',
    exercise:{q:'¿Cuánto es 2 + 2?',o:['3','4']},
    tries:2
  });
  assert.match(prompt,/Responde en Español, máximo 4 frases/);
  assert.match(prompt,/nunca reveles la opción correcta/);
  assert.match(prompt,/Ejercicio: ¿Cuánto es 2 \+ 2\? Opciones: 3 \| 4/);
  assert.match(prompt,/Intentos fallidos de esta pregunta: 2$/);
  assert.equal(tutorErrorMessage({code:'timeout'}),'El modelo tardó demasiado en responder. Inténtalo de nuevo.');
  assert.equal(tutorErrorMessage({code:''}),'No pude responder ahora (error). Revisa la terminal del proxy del tutor.');
});

test('Rust renders the practice home screen and escapes learner-generated text',()=>{
  const html=renderPracticeHome({
    title:'<Refuerzo>',
    subtitle:'Subtítulo',
    hasWeaknesses:true,
    active:true,
    lowHealth:true,
    guest:false,
    duelEnabled:true,
    theoryTotal:2,
    theoryDue:1,
    theoryFresh:3,
    planText:'<plan>',
    showRetention:true,
    retainedNow:0.5,
    retainedIn7:0.25,
    coachBusy:false,
    aiPlan:false,
    weak:[{title:'<tema>',explanation:'Fallas al intentar',icon:'🎯',strength:0.75,lessonIds:['l1','l2']}]
  });
  assert.match(html,/&lt;Refuerzo&gt;/);
  assert.match(html,/&lt;plan&gt;/);
  assert.match(html,/width:50%/);
  assert.match(html,/data-review-lessons="l1,l2"/);
  assert.match(html,/Fallas al intentar · dominas ~75 %/);
});

test('Rust renders challenges and achievement screens from sanitized view data',()=>{
  const challenges=renderChallenges({
    month:{name:'Diciembre',next:'Enero',left:1,goal:10,n:5,done:false,color:'#ffc800'},
    timeLeft:'3 HORAS',
    clockHtml:'<svg class="clock"></svg>',
    currentMedalHtml:'<svg class="current"></svg>',
    quests:[{
      state:'ready',done:true,icon:'🎯',text:'<reto>',n:2,shown:2,v:2,
      gems:20,slot:1,title:'Abrir cofre: +20 gemas',
      chestHtml:'<svg class="chest"></svg>'
    }],
    medals:[{next:true,medalHtml:'<svg></svg>',title:'Próxima'}]
  });
  assert.match(challenges.main,/1 DÍA/);
  assert.match(challenges.main,/&lt;reto&gt;/);
  assert.match(challenges.main,/class="chest ready"/);
  assert.match(challenges.medals,/class="mr next"/);

  const shell=renderAchievementsShell({
    doneText:'1',totalText:'2',gemsText:'5',percent:50,query:'<b>',
    difficulties:[{index:0,color:'#fff',name:'Fácil',won:1,total:2,selected:true,faceHtml:'<svg></svg>'}],
    categories:[{key:'all',name:'Todos',icon:'✨',count:2,selected:true}]
  });
  assert.match(shell,/value="&lt;b&gt;"/);
  assert.match(shell,/data-diff="0"/);

  const result=renderAchievementResults({
    empty:false,remaining:2,
    items:[{
      hidden:false,unlocked:false,isNew:false,color:'#58cc02',faceHtml:'<svg></svg>',
      name:'<logro>',description:'Descripción',difficulty:'Normal',gems:10,
      progress:{max:10,value:2,width:25,valueText:'2',maxText:'10'}
    }]
  });
  assert.match(result.list,/&lt;logro&gt;/);
  assert.match(result.list,/width:25%/);
  assert.match(result.more,/Mostrar más \(2\)/);
});

test('Rust renders settings and guide templates with escaped dynamic content',()=>{
  const settings=renderSettings({
    languageCount:'7,910',
    translationUrl:'"><script>bad()</script>',
    tutorUrl:'http://localhost:11434',
    tutorModel:'llama3',
    key:'<secret>',
    resetArmed:true,
    guest:false,
    name:'<Learner>',
    email:'a&b@example.test',
    switches:{sfx:true,music:false}
  });
  assert.match(settings,/&quot;&gt;&lt;script&gt;bad\(\)&lt;\/script&gt;/);
  assert.match(settings,/&lt;Learner&gt;/);
  assert.match(settings,/a&amp;b@example\.test/);
  assert.match(settings,/¿SEGURO\? TOCA DE NUEVO/);
  assert.match(settings,/data-sw="sfx"/);
  assert.match(settings,/aria-checked="false" aria-label="Música de fondo"/);

  const guide=renderGuide({
    hasGuide:true,color:'<red>',avatarHtml:'<svg class="avatar"></svg>',
    section:'2&3',unitTitle:'<title>',intro:'Intro & details',place:'Lugar'
  });
  assert.match(guide,/<svg class="avatar"><\/svg>/);
  assert.match(guide,/style="--u:&lt;red&gt;"/);
  assert.match(guide,/Guía de la sección 2&amp;3/);
  assert.match(guide,/&lt;title&gt;\. Intro &amp; details/);
  assert.match(renderGuide({hasGuide:false}),/Esta unidad aún no tiene guía/);

  const body=renderGuideBody({
    terms:[{title:'<concept>',description:'A&B',formula:'x<y'}],
    facts:['<fact>'],
    timeline:[['<year>','<event>']]
  });
  assert.match(body,/data-say="&lt;concept&gt;\. A&amp;B"/);
  assert.match(body,/<code>x&lt;y<\/code>/);
  assert.match(body,/&lt;fact&gt;/);
  assert.match(body,/&lt;year&gt;/);
  assert.match(body,/&lt;event&gt;/);
  assert.match(renderGuideBody({terms:[],facts:[],timeline:[]}),/Nada coincide/);
});

test('Rust filters guide terms, facts, and timeline with accent-insensitive search',()=>{
  const filtered=filterGuideContent({
    query:'razon',
    terms:[
      {t:'Derivada',d:'Razón de cambio',f:'f′(x)'},
      {t:'Integral',d:'Área acumulada'}
    ],
    facts:['La derivada mide la razón de cambio.','La integral acumula área.'],
    timeline:[['1665','Newton estudia la razón de cambio.'],['1675','Leibniz escribe integrales.']]
  });
  assert.deepEqual(filtered.terms,[{title:'Derivada',description:'Razón de cambio',formula:'f′(x)'}]);
  assert.deepEqual(filtered.facts,['La derivada mide la razón de cambio.']);
  assert.deepEqual(filtered.timeline,[['1665','Newton estudia la razón de cambio.']]);
});

test('Rust renders profile screens, friends, and editor from structured data',()=>{
  const profile=renderProfile({
    bg:'<color>',avatarHtml:'<svg class="avatar"></svg>',name:'<Player>',
    countryName:'México',countryFlagHtml:'🇲🇽',user:'user&name',joined:'enero de 2026',
    friendsCount:1,blockedCount:0,tab:'fr',
    clan:{id:'cl"&',emoji:'🛡️',name:'<clan>'},
    courseName:'Matemáticas',courseBadgeHtml:'📐',
    stats:[{icon:'🔥',value:'7',label:'racha'}],
    courses:[{name:'<Curso>',badgeHtml:'📐',level:2,score:'60',percent:50,into:10,need:20,nextLevel:3}],
    xpHtml:'<div class="xbox">chart</div>',
    recent:[{color:'#58cc02',faceHtml:'<svg></svg>',name:'<Logro>',description:'D',gems:5}],
    people:[{id:'p"&',name:'<Friend>',avatarHtml:'<span class="av">F</span>',flagHtml:'🇨🇱',wk:'3',action:'unf'}],
    peopleEmpty:'empty',suggestions:[],suggestionsEmpty:'No suggestions',query:'q"&'
  });

  assert.match(profile,/style="background:&lt;color&gt;"/);
  assert.match(profile,/&lt;Player&gt;/);
  assert.match(profile,/data-clan="cl&quot;&amp;"/);
  assert.match(profile,/&lt;Curso&gt;/);
  assert.match(profile,/data-unf="p&quot;&amp;"/);
  assert.match(profile,/&lt;Friend&gt;/);
  assert.match(profile,/value="q&quot;&amp;"/);
  assert.match(profile,/<div class="xbox">chart<\/div>/);

  const people=renderProfilePeople({
    items:[{id:'1',name:'<Name>',avatarHtml:'<span>A</span>',flagHtml:'🇲🇽',wk:4,action:'add'}],
    emptyText:'none'
  });
  assert.match(people,/&lt;Name&gt;/);
  assert.match(people,/data-add="1"/);
  assert.match(renderProfilePeople({items:[],emptyText:'none'}),/none/);

  const editor=renderProfileEditor({
    bg:'#1cb0f6',skin:'#fcd5b0',hair:'#3a2a20',shirt:'#f2c63c',style:0,glass:2,
    avatarHtml:'<svg></svg>',name:'<N>',user:'u',
    countries:[{code:'MX',name:'México',flagHtml:'🇲🇽',selected:true}],
  });
  assert.match(editor,/&lt;N&gt;/);
  assert.match(editor,/value="MX" selected/);
  assert.match(editor,/data-o="bg"/);
  assert.match(editor,/data-o="style"/);
  assert.match(editor,/class="sw sel" data-o="bg" data-v="#1cb0f6"/);
  assert.match(editor,/data-v="2">Redondos<\/button>/);
});

test('Rust builds profile statistic cards with JavaScript-compatible values',()=>{
  const cards=profileStatistics({
    state:{
      s:1234,xp:9876543,c:{les:12},bs:20,
      wr:{first:0,second:1,third:4},ach:{one:true},g:1500
    },
    leagueName:'Oro',leagueDivision:2,leagueBadgeHtml:'<svg></svg>',
    achievementTotal:400
  });
  assert.deepEqual(cards.map(({value})=>value),[
    '1,234','9,876,543','Oro 2','2','1,234','12','1 / 400','1,500'
  ]);
  assert.equal(cards[2].iconHtml,'<svg></svg>');
});

test('Rust owns profile defaults, avatar markup, avatar payloads, and save normalization',()=>{
  assert.equal(profileDefaults({name:'Ana'}).name,'Ana');
  assert.equal(profileDefaults({}).user,'jugador');
  const avatar=profileAvatar({
    id:'au-test',size:26,name:'<Ana>',hair:'#111',skin:'#222',shirt:'#333',
    style:2,glass:2,acc:5,aura:'#abc'
  });
  assert.match(avatar,/width="26" height="26"/);
  assert.match(avatar,/aria-label="Avatar de &lt;Ana&gt;"/);
  assert.match(avatar,/id="au-test"/);
  assert.match(avatar,/stroke="#ffe27a"/);
  assert.deepEqual(profileAvatarPayload({bg:'blue',acc:0,aura:''}),{
    bg:'blue',acc:0,aura:''
  });
  const result=normalizeProfileSave({
    draft:{name:' Ana ',user:'A-na',country:'MX',bg:'#fff',acc:0,aura:''},
    currentUsername:'ana'
  });
  assert.equal(result.profile.name,'Ana');
  assert.equal(result.profile.user,'ana');
  assert.equal(result.body.displayName,'Ana');
  assert.equal(result.body.username,undefined);
  assert.deepEqual(result.body.avatar,{bg:'#fff',acc:0,aura:''});
});

test('Rust renders store, battle pass, and league screens with escaped view data',()=>{
  const store=renderShop({
    tab:'t',
    store:{
      month:'Diciembre',
      lifeRows:[{icon:'❤️',title:'Vidas',text:'Recarga',action:'hp',buttonText:'OBTENER POR',price:350}],
      boostRows:[{icon:'🧊',title:'Protector',text:'Racha',extra:'0 / 2 EQUIPADOS',action:'prot',buttonText:'COMPRAR',price:200}]
    }
  });
  assert.match(store,/Pase de batalla de Diciembre/);
  assert.match(store,/data-act="hp"/);
  assert.match(store,/<span class="gm">💎 350<\/span>/);
  assert.match(store,/0 \/ 2 EQUIPADOS/);

  const skins=renderShop({
    tab:'s',skins:{
      background:'#123',avatarHtml:'<svg></svg>',hours:1,ownedCount:1,totalCount:20,
      featured:{id:'item',name:'<Skin>',rarityName:'Raro',rarityColor:'#1cb0f6',avatarHtml:'<svg></svg>',type:'Atuendo',state:'buy',price:800},
      daily:[],owned:[]
    }
  });
  assert.match(skins,/&lt;Skin&gt;/);
  assert.match(skins,/data-buy="item"/);
  assert.match(skins,/1 HORA/);
  assert.match(skins,/Mi casillero/);

  const pass=renderShop({
    tab:'p',pass:{season:'DICIEMBRE',level:2,levelCount:30,percent:45,summary:'20 / 100 EXP',price:500,canBuy:false,
      rows:[{level:1,active:true,cells:[{state:'ready',disabled:false,claim:true,claimKey:'f1',icon:'💎',text:'+10'},{premium:true,state:'wait',disabled:true,mark:'🔒'}]}]}
  });
  assert.match(pass,/data-act="passbuy" disabled/);
  assert.match(pass,/data-claim="f1"/);
  assert.match(pass,/class="bpr on"/);

  const leagues=renderLeagues({
    league:'<Liga>',division:'II',days:7,timeLeft:'2 días',promote:2,demote:1,cyclePercent:40,
    badgeHtml:'<svg></svg>',divisions:[{name:'II',selected:true}],
    steps:[{index:0,name:'Papel',badgeHtml:'<svg></svg>',locked:false,me:true,division:'II'}],
    tabs:[{key:'group',labelHtml:'MI GRUPO',selected:true}]
  });
  assert.match(leagues,/Liga &lt;Liga&gt;/);
  assert.match(leagues,/id="rk-area"/);
  assert.match(leagues,/data-tab="group"/);

  const group=renderLeagueGroup({
    days:7,timeLeft:'2 días',promote:1,demote:1,
    rows:[{id:'x',name:'<Me>',xp:10,me:true,avatarHtml:'<span></span>'},{id:'y',name:'Other',xp:5,avatarHtml:'<span></span>'}]
  });
  assert.match(group,/▲ ZONA DE ASCENSO/);
  assert.match(group,/▼ ZONA DE DESCENSO/);
  assert.match(group,/<span class="nm">Tú<\/span>/);

  const board=renderLeagueBoard({
    world:false,metric:'wk',countryName:'México',countryFlagHtml:'🇲🇽',league:'Oro',
    hasRank:true,meRank:12,capped:true,myLeague:true,
    leagues:[{name:'Oro',index:9,selected:true,badgeHtml:'<svg></svg>'}],
    countries:[{code:'MX',name:'México',selected:true,flagHtml:'🇲🇽'}],
    rows:[{id:'p&',name:'<Player>',rankLabel:'🥇',avatarHtml:'<span></span>',flagHtml:'🇲🇽',value:55}],
    emptyText:'no rows',cut:false,error:false,hasMore:true
  });
  assert.match(board,/data-player="p&amp;"/);
  assert.match(board,/&lt;Player&gt;/);
  assert.match(board,/Tu puesto: <b>#12\+<\/b>/);
  assert.match(board,/data-more/);
});

test('Rust renders clan views and dialogs while escaping member-controlled fields',()=>{
  const detail=renderClans({
    body:'detail',open:true,tab:'explore',hasMine:true,
    clan:{
      id:'c1',name:'<Clan>',description:'A&B',emoji:'🛡️',color:'#1cb0f6',
      n:2,max:50,full:false,mine:true,leader:true,open:true,created:'enero',
      weeklyXp:80,occupancy:4,sub:'members',
      members:[{
        id:'u&1',name:'<Member>',me:false,leader:false,role:'coleader',
        rank:1,avatarHtml:'<span class="av">M</span>',flagHtml:'🇲🇽',weeklyXp:40
      }]
    },
    modal:'leave',leaveModal:{name:'<Clan>',leader:true}
  });
  assert.match(detail,/data-a="back"/);
  assert.match(detail,/&lt;Clan&gt;/);
  assert.match(detail,/A&amp;B/);
  assert.match(detail,/data-player="u&amp;1"/);
  assert.match(detail,/&lt;Member&gt;/);
  assert.match(detail,/data-role="member"/);
  assert.match(detail,/¿Disolver &lt;Clan&gt;\?/);

  const empty=renderClans({
    body:'empty',tab:'mine',open:false,hasMine:false,max:50,
    modal:'create',
    createModal:{
      name:'Clan & name',description:'<description>',emoji:'🔥',color:'#1cb0f6',
      error:'invalid',max:50,emojis:['🛡️','🔥'],colors:['#1cb0f6','#58cc02']
    },
    invites:[{
      id:'invite-1',inviter:'<Owner>',max:50,
      clan:{name:'<Invited>',emoji:'📐',color:'#58cc02',n:4,full:false,max:50}
    }]
  });
  assert.match(empty,/data-a="new"/);
  assert.match(empty,/&lt;description&gt;/);
  assert.match(empty,/data-v="🔥"/);
  assert.match(empty,/&lt;Owner&gt;/);
  assert.match(empty,/&lt;Invited&gt;/);
  assert.match(empty,/data-a="acc"/);

  const list=renderClans({
    body:'list',tab:'explore',open:false,hasMine:true,
    query:'<search>',onlyOpen:true,clans:[{
      id:'clan-1',name:'<League>',emoji:'🛡️',color:'#1cb0f6',
      n:5,max:50,full:false,mine:true,weeklyXp:100
    }],modal:'invite',
    inviteModal:{
      members:5,max:50,query:'friend',full:false,error:'',
      candidates:[{
        id:'person&2',name:'<Friend>',avatarHtml:'<span></span>',
        flagHtml:'🇨🇱',friend:true
      }]
    }
  });
  assert.match(list,/value="&lt;search&gt;"/);
  assert.match(list,/data-open="clan-1"/);
  assert.match(list,/&lt;League&gt;/);
  assert.match(list,/data-a="inv" data-id="person&amp;2"/);
  assert.match(list,/&lt;Friend&gt;/);
});

test('Rust renders clan chat and war states from API data',()=>{
  assert.match(renderClanChatShell(),/id="ch-log"/);
  const messages=renderClanChatMessages({
    moderator:true,
    messages:[
      {id:1,kind:'system',body:'<System>',time:'10:00'},
      {id:2,kind:'text',body:'<Message>',time:'10:01',mine:false,user:'user&1',name:'<Name>'},
      {id:3,kind:'text',body:'mine',time:'10:02',mine:true}
    ]
  });
  assert.match(messages,/&lt;System&gt;/);
  assert.match(messages,/data-player="user&amp;1"/);
  assert.match(messages,/&lt;Name&gt;/);
  assert.match(messages,/&lt;Message&gt;/);
  assert.equal((messages.match(/data-del=/g)||[]).length,2);
  assert.match(renderClanChatMessages({messages:[]}),/Aún no hay mensajes/);

  const active=renderClanWar({
    state:{
      ok:true,canSearch:true,
      war:{
        size:2,endsAt:123,
        you:{name:'<Mine>',color:'#58cc02',emoji:'🛡️',lessons:3},
        them:{name:'Rival',color:'#ff4b4b',emoji:'🔥',lessons:1},
        mine:{cap:5,onRoster:true,lessons:2},
        players:[
          {mine:true,me:true,name:'Player',lessons:2},
          {mine:false,me:false,name:'<Enemy>',lessons:1}
        ]
      }
    },
    history:{
      record:{wins:1,losses:0,draws:0},
      wars:[{result:'win',opponent:'<Opponent>',size:2,mine:3,theirs:1}]
    },
    message:'<warning>'
  });
  assert.match(active,/&lt;Mine&gt;/);
  assert.match(active,/data-until="123"/);
  assert.match(active,/&lt;Enemy&gt;/);
  assert.match(active,/HISTORIAL · 1G 0P 0E/);
  assert.match(active,/&lt;Opponent&gt;/);
  assert.match(active,/&lt;warning&gt;/);

  const queue=renderClanWar({
    state:{ok:true,queue:{size:3},canSearch:true,sizes:[2,3],hours:24},
    size:3,history:{record:{wins:0,losses:0,draws:0},wars:[]},message:''
  });
  assert.match(queue,/Buscando un clan rival/);
  assert.match(queue,/data-w="cancel"/);
  assert.match(renderClanWar({state:null}),/Cargando guerra/);
});

test('Rust renders authentication gates, landing views, and public player profiles',()=>{
  const gate=renderGate({
    title:'<Profile>',text:'Keep progress & continue',
    bullHtml:'<svg class="bull"></svg>'
  });
  assert.match(gate,/<svg class="bull"><\/svg>/);
  assert.match(gate,/&lt;Profile&gt;/);
  assert.match(gate,/Keep progress &amp; continue/);
  assert.match(gate,/data-gate="register"/);

  const home=renderLanding({view:'home',bullHtml:'<svg></svg>'});
  assert.match(home,/id="landing-language-picker"/);
  assert.match(home,/data-guest/);
  assert.match(home,/<svg><\/svg>/);
  assert.match(renderLanding({view:'register'}),/Crea tu perfil/);
  assert.match(renderLanding({view:'login'}),/data-go="register"/);
  assert.match(renderLandingGoogle({googleHtml:'<svg class="google"></svg>'}),/CONTINUAR CON GOOGLE/);

  const player=renderPlayer({
    state:'profile',name:'<Player>',background:'#fff',
    avatarHtml:'<svg></svg>',countryName:'México',countryFlagHtml:'🇲🇽',
    username:'user&name',joined:'enero de 2026',friends:4,
    clan:{id:'cl&1',emoji:'🛡️',name:'<Clan>'},
    isMe:false,blocked:false,friend:true,worldRank:5,countryRank:2,league:'Oro',
    stats:[{icon:'🔥',value:7,label:'racha'}],
    courses:[{name:'<Course>',badgeHtml:'📐',level:2,score:20,percent:50,into:10,need:10,nextLevel:3}],
    xpHtml:'<div class="xbox">xp</div>',modal:'report',
    reportReasons:[{key:'name',label:'Nombre ofensivo'}],reportError:''
  });
  assert.match(player,/&lt;Player&gt;/);
  assert.match(player,/data-clan="cl&amp;1"/);
  assert.match(player,/&lt;Course&gt;/);
  assert.match(player,/data-a="unfriend"/);
  assert.match(player,/Reportar a &lt;Player&gt;/);
  assert.match(player,/name="rr" value="name"/);
  assert.match(player,/<div class="xbox">xp<\/div>/);
  assert.match(renderPlayer({state:'loading'}),/Cargando/);
  assert.match(renderPlayer({state:'missing'}),/No encontramos a este jugador/);
});
