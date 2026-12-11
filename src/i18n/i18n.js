import {EN_CATALOG,EN_TEMPLATES} from './en-catalog.js';
import {ruleTranslate} from './en-rules.js';
import {languageRecord} from './language-picker.js';

const BUILTIN={
  es:{'🏠 APRENDER':'🏠 APRENDER','🏋️ PRACTICAR':'🏋️ PRACTICAR','🛡️ LIGAS':'🛡️ LIGAS','🏰 CLANES':'🏰 CLANES','🎁 DESAFÍOS':'🎁 DESAFÍOS','🏆 LOGROS':'🏆 LOGROS','PERFIL':'PERFIL','🛒 TIENDA':'🛒 TIENDA','⚙️ AJUSTES':'⚙️ AJUSTES','🔊 SONIDO':'🔊 SONIDO','Preferencias':'Preferencias','Experiencia en lecciones':'Experiencia en lecciones','Apariencia':'Apariencia','Tus datos':'Tus datos','Cuenta':'Cuenta','Idioma de la interfaz':'Idioma de la interfaz','Buscar idioma…':'Buscar idioma…','Guardar':'Guardar','Exportar progreso':'Exportar progreso','Importar':'Importar','Cerrar sesión':'Cerrar sesión'},
  en:{'pendiente =':'slope =','🤖 Tutor IA':'🤖 AI Tutor','Dame una pista':'Give me a hint','Explícame el concepto':'Explain the concept','¿Por qué?':'Why?','Escribe tu duda...':'Type your question...','Escribe tu duda…':'Type your question…','Pensando…':'Thinking…','No puedo conectar con el tutor. Revisa que el proxy del tutor esté corriendo (npm run tutor) y vuelve a intentarlo.':'I can\'t reach the tutor. Check that the tutor proxy is running (npm run tutor) and try again.','El modelo tardó demasiado en responder. Inténtalo de nuevo.':'The model took too long to answer. Please try again.','Demasiadas preguntas seguidas. Espera un momento.':'Too many questions in a row. Wait a moment.','El servidor IA rechazó la credencial configurada.':'The AI server rejected the configured key.','🏠 APRENDER':'🏠 LEARN','🏋️ PRACTICAR':'🏋️ PRACTICE','🛡️ LIGAS':'🛡️ LEAGUES','🏰 CLANES':'🏰 CLANS','🎁 DESAFÍOS':'🎁 CHALLENGES','🏆 LOGROS':'🏆 ACHIEVEMENTS','PERFIL':'PROFILE','🛒 TIENDA':'🛒 SHOP','⚙️ AJUSTES':'⚙️ SETTINGS','🔊 SONIDO':'🔊 SOUND','Preferencias':'Settings','Experiencia en lecciones':'Lesson experience','Apariencia':'Appearance','Tus datos':'Your data','Cuenta':'Account','Idioma de la interfaz':'Interface language','Buscar idioma…':'Search languages…','Guardar':'Save','Exportar progreso':'Export progress','Importar':'Import','CERRAR SESIÓN':'LOG OUT','La forma gratuita, divertida y eficaz de aprender ingeniería y cálculo':'A free, fun and effective way to learn engineering and calculus','COMIENZA YA':'GET STARTED','YA TENGO UNA CUENTA':'I ALREADY HAVE AN ACCOUNT','Probar sin cuenta':'Try without an account','Crea tu perfil':'Create your profile','Ingresar':'Sign in','Nombre':'Name','Correo':'Email','Contraseña':'Password','CREAR CUENTA':'CREATE ACCOUNT','REGÍSTRATE':'SIGN UP','Volver':'Back','Efectos de sonido':'Sound effects','Música de fondo':'Background music','Animaciones':'Animations','Modo oscuro':'Dark mode','PREDETERMINADO':'SYSTEM DEFAULT','OSCURO':'DARK','CLARO':'LIGHT'},
  pt:{'🏠 APRENDER':'🏠 APRENDER','🏋️ PRACTICAR':'🏋️ PRATICAR','🛡️ LIGAS':'🛡️ LIGAS','🏰 CLANES':'🏰 CLÃS','🎁 DESAFÍOS':'🎁 DESAFIOS','🏆 LOGROS':'🏆 CONQUISTAS','PERFIL':'PERFIL','🛒 TIENDA':'🛒 LOJA','⚙️ AJUSTES':'⚙️ CONFIGURAÇÕES','🔊 SONIDO':'🔊 SOM','Preferencias':'Preferências','Experiencia en lecciones':'Experiência nas lições','Apariencia':'Aparência','Tus datos':'Seus dados','Cuenta':'Conta','Idioma de la interfaz':'Idioma da interface','Buscar idioma…':'Buscar idiomas…','Guardar':'Salvar','Exportar progreso':'Exportar progresso','Importar':'Importar','CERRAR SESIÓN':'SAIR','La forma gratuita, divertida y eficaz de aprender ingeniería y cálculo':'Uma forma gratuita, divertida e eficaz de aprender engenharia e cálculo','COMIENZA YA':'COMECE AGORA','YA TENGO UNA CUENTA':'JÁ TENHO UMA CONTA','Probar sin cuenta':'Experimentar sem conta','Ingresar':'Entrar','Nombre':'Nome','Correo':'E-mail','Contraseña':'Senha','CREAR CUENTA':'CRIAR CONTA','REGÍSTRATE':'CADASTRE-SE','pendiente =':'inclinação =','🤖 Tutor IA':'🤖 Tutor de IA','Dame una pista':'Me dê uma dica','Explícame el concepto':'Explique o conceito','¿Por qué?':'Por quê?','Escribe tu duda...':'Escreva sua dúvida...','Escribe tu duda…':'Escreva sua dúvida…','Pensando…':'Pensando…','No puedo conectar con el tutor. Revisa que el proxy del tutor esté corriendo (npm run tutor) y vuelve a intentarlo.':'Não consigo me conectar ao tutor. Verifique se o proxy do tutor está em execução (npm run tutor) e tente novamente.','El modelo tardó demasiado en responder. Inténtalo de nuevo.':'O modelo demorou demais para responder. Tente novamente.','Demasiadas preguntas seguidas. Espera un momento.':'Perguntas demais seguidas. Aguarde um momento.','El servidor IA rechazó la credencial configurada.':'O servidor de IA rejeitou a chave configurada.','Crea tu perfil':'Crie seu perfil','Volver':'Voltar','Efectos de sonido':'Efeitos sonoros','Música de fondo':'Música de fundo','Animaciones':'Animações','Modo oscuro':'Modo escuro','PREDETERMINADO':'PADRÃO DO SISTEMA','OSCURO':'ESCURO','CLARO':'CLARO'},
  fr:{'🏠 APRENDER':'🏠 APPRENDRE','🏋️ PRACTICAR':'🏋️ PRATIQUER','🛡️ LIGAS':'🛡️ LIGUES','🏰 CLANES':'🏰 CLANS','🎁 DESAFÍOS':'🎁 DÉFIS','🏆 LOGROS':'🏆 SUCCÈS','PERFIL':'PROFIL','🛒 TIENDA':'🛒 BOUTIQUE','⚙️ AJUSTES':'⚙️ PARAMÈTRES','🔊 SONIDO':'🔊 SON','Preferencias':'Préférences','Experiencia en lecciones':'Expérience des leçons','Apariencia':'Apparence','Tus datos':'Vos données','Cuenta':'Compte','Idioma de la interfaz':'Langue de l’interface','Buscar idioma…':'Rechercher une langue…','Guardar':'Enregistrer','Exportar progreso':'Exporter la progression','Importar':'Importer','CERRAR SESIÓN':'SE DÉCONNECTER','La forma gratuita, divertida y eficaz de aprender ingeniería y cálculo':'Une façon gratuite, ludique et efficace d’apprendre l’ingénierie et le calcul','COMIENZA YA':'COMMENCER','YA TENGO UNA CUENTA':'J’AI DÉJÀ UN COMPTE','Probar sin cuenta':'Essayer sans compte','Ingresar':'Se connecter','Nombre':'Nom','Correo':'E-mail','Contraseña':'Mot de passe','CREAR CUENTA':'CRÉER UN COMPTE','REGÍSTRATE':'S’INSCRIRE','pendiente =':'pente =','🤖 Tutor IA':'🤖 Tuteur IA','Dame una pista':'Donnez-moi un indice','Explícame el concepto':'Expliquez-moi le concept','¿Por qué?':'Pourquoi ?','Escribe tu duda...':'Écrivez votre question...','Escribe tu duda…':'Écrivez votre question…','Pensando…':'Réflexion…','No puedo conectar con el tutor. Revisa que el proxy del tutor esté corriendo (npm run tutor) y vuelve a intentarlo.':'Impossible de joindre le tuteur. Vérifiez que le proxy du tuteur est en cours d\'exécution (npm run tutor), puis réessayez.','El modelo tardó demasiado en responder. Inténtalo de nuevo.':'Le modèle a mis trop de temps à répondre. Veuillez réessayer.','Demasiadas preguntas seguidas. Espera un momento.':'Trop de questions à la suite. Patientez un instant.','El servidor IA rechazó la credencial configurada.':'Le serveur d\'IA a refusé la clé configurée.','Crea tu perfil':'Créez votre profil','Volver':'Retour','Efectos de sonido':'Effets sonores','Música de fondo':'Musique de fond','Animaciones':'Animations','Modo oscuro':'Mode sombre','PREDETERMINADO':'PAR DÉFAUT','OSCURO':'SOMBRE','CLARO':'CLAIR'},
  de:{'🏠 APRENDER':'🏠 LERNEN','🏋️ PRACTICAR':'🏋️ ÜBEN','🛡️ LIGAS':'🛡️ LIGEN','🏰 CLANES':'🏰 CLANS','🎁 DESAFÍOS':'🎁 HERAUSFORDERUNGEN','🏆 LOGROS':'🏆 ERFOLGE','PERFIL':'PROFIL','🛒 TIENDA':'🛒 SHOP','⚙️ AJUSTES':'⚙️ EINSTELLUNGEN','🔊 SONIDO':'🔊 TON','Preferencias':'Einstellungen','Experiencia en lecciones':'Lernerlebnis','Apariencia':'Darstellung','Tus datos':'Deine Daten','Cuenta':'Konto','Idioma de la interfaz':'Sprache der Benutzeroberfläche','Buscar idioma…':'Sprache suchen…','Guardar':'Speichern','Exportar progreso':'Lernfortschritt exportieren','Importar':'Importieren','CERRAR SESIÓN':'ABMELDEN','La forma gratuita, divertida y eficaz de aprender ingeniería y cálculo':'Kostenlos und spielerisch Ingenieurwissenschaften und Analysis lernen','COMIENZA YA':'JETZT STARTEN','YA TENGO UNA CUENTA':'ICH HABE BEREITS EIN KONTO','Probar sin cuenta':'Ohne Konto ausprobieren','Ingresar':'Anmelden','Nombre':'Name','Correo':'E-Mail','Contraseña':'Passwort','CREAR CUENTA':'KONTO ERSTELLEN','REGÍSTRATE':'REGISTRIEREN','pendiente =':'Steigung =','🤖 Tutor IA':'🤖 KI-Tutor','Dame una pista':'Gib mir einen Hinweis','Explícame el concepto':'Erkläre mir das Konzept','¿Por qué?':'Warum?','Escribe tu duda...':'Schreib deine Frage...','Escribe tu duda…':'Schreib deine Frage…','Pensando…':'Denke nach…','No puedo conectar con el tutor. Revisa que el proxy del tutor esté corriendo (npm run tutor) y vuelve a intentarlo.':'Ich kann den Tutor nicht erreichen. Prüfe, ob der Tutor-Proxy läuft (npm run tutor), und versuche es erneut.','El modelo tardó demasiado en responder. Inténtalo de nuevo.':'Das Modell hat zu lange für die Antwort gebraucht. Versuche es noch einmal.','Demasiadas preguntas seguidas. Espera un momento.':'Zu viele Fragen hintereinander. Warte einen Moment.','El servidor IA rechazó la credencial configurada.':'Der KI-Server hat den konfigurierten Schlüssel abgelehnt.','Crea tu perfil':'Erstelle dein Profil','Volver':'Zurück','Efectos de sonido':'Soundeffekte','Música de fondo':'Hintergrundmusik','Animaciones':'Animationen','Modo oscuro':'Dunkelmodus','PREDETERMINADO':'SYSTEMSTANDARD','OSCURO':'DUNKEL','CLARO':'HELL'},
  it:{'🏠 APRENDER':'🏠 IMPARA','🏋️ PRACTICAR':'🏋️ ESERCITATI','🛡️ LIGAS':'🛡️ LEGHE','🏰 CLANES':'🏰 CLAN','🎁 DESAFÍOS':'🎁 SFIDE','🏆 LOGROS':'🏆 RISULTATI','PERFIL':'PROFILO','🛒 TIENDA':'🛒 NEGOZIO','⚙️ AJUSTES':'⚙️ IMPOSTAZIONI','🔊 SONIDO':'🔊 SUONO','Preferencias':'Preferenze','Experiencia en lecciones':'Esperienza delle lezioni','Apariencia':'Aspetto','Tus datos':'I tuoi dati','Cuenta':'Account','Idioma de la interfaz':'Lingua dell’interfaccia','Buscar idioma…':'Cerca lingua…','Guardar':'Salva','Exportar progreso':'Esporta progressi','Importar':'Importa','CERRAR SESIÓN':'ESCI','La forma gratuita, divertida y eficaz de aprender ingeniería y cálculo':'Il modo gratuito, divertente ed efficace per imparare ingegneria e calcolo','COMIENZA YA':'INIZIA ORA','YA TENGO UNA CUENTA':'HO GIÀ UN ACCOUNT','Probar sin cuenta':'Prova senza account','Ingresar':'Accedi','Nombre':'Nome','Correo':'E-mail','Contraseña':'Password','CREAR CUENTA':'CREA ACCOUNT','REGÍSTRATE':'REGISTRATI'},
  ru:{'🏠 APRENDER':'🏠 УЧИТЬСЯ','🏋️ PRACTICAR':'🏋️ ПРАКТИКА','🛡️ LIGAS':'🛡️ ЛИГИ','🏰 CLANES':'🏰 КЛАНЫ','🎁 DESAFÍOS':'🎁 ЗАДАНИЯ','🏆 LOGROS':'🏆 ДОСТИЖЕНИЯ','PERFIL':'ПРОФИЛЬ','🛒 TIENDA':'🛒 МАГАЗИН','⚙️ AJUSTES':'⚙️ НАСТРОЙКИ','🔊 SONIDO':'🔊 ЗВУК','Preferencias':'Настройки','Experiencia en lecciones':'Обучение','Apariencia':'Внешний вид','Tus datos':'Ваши данные','Cuenta':'Аккаунт','Idioma de la interfaz':'Язык интерфейса','Buscar idioma…':'Поиск языка…','Guardar':'Сохранить','Exportar progreso':'Экспорт прогресса','Importar':'Импорт','CERRAR SESIÓN':'ВЫЙТИ','La forma gratuita, divertida y eficaz de aprender ingeniería y cálculo':'Бесплатный и увлекательный способ изучать инженерию и математический анализ','COMIENZA YA':'НАЧАТЬ','YA TENGO UNA CUENTA':'У МЕНЯ УЖЕ ЕСТЬ АККАУНТ','Probar sin cuenta':'Попробовать без аккаунта','Ingresar':'Войти','Nombre':'Имя','Correo':'Электронная почта','Contraseña':'Пароль','CREAR CUENTA':'СОЗДАТЬ АККАУНТ','REGÍSTRATE':'РЕГИСТРАЦИЯ','pendiente =':'наклон =','🤖 Tutor IA':'🤖 ИИ-репетитор','Dame una pista':'Дайте мне подсказку','Explícame el concepto':'Объясните концепцию','¿Por qué?':'Почему?','Escribe tu duda...':'Напишите свой вопрос...','Escribe tu duda…':'Напишите свой вопрос…','Pensando…':'Думаю…','No puedo conectar con el tutor. Revisa que el proxy del tutor esté corriendo (npm run tutor) y vuelve a intentarlo.':'Не удаётся связаться с репетитором. Проверьте, запущен ли прокси репетитора (npm run tutor), и попробуйте снова.','El modelo tardó demasiado en responder. Inténtalo de nuevo.':'Модель слишком долго отвечала. Попробуйте ещё раз.','Demasiadas preguntas seguidas. Espera un momento.':'Слишком много вопросов подряд. Подождите немного.','El servidor IA rechazó la credencial configurada.':'ИИ-сервер отклонил настроенный ключ.','Crea tu perfil':'Создайте профиль','Volver':'Назад','Efectos de sonido':'Звуковые эффекты','Música de fondo':'Фоновая музыка','Animaciones':'Анимации','Modo oscuro':'Тёмная тема','PREDETERMINADO':'КАК В СИСТЕМЕ','OSCURO':'ТЁМНАЯ','CLARO':'СВЕТЛАЯ'},
  zh:{'🏠 APRENDER':'🏠 学习','🏋️ PRACTICAR':'🏋️ 练习','🛡️ LIGAS':'🛡️ 联赛','🏰 CLANES':'🏰 部落','🎁 DESAFÍOS':'🎁 挑战','🏆 LOGROS':'🏆 成就','PERFIL':'个人资料','🛒 TIENDA':'🛒 商店','⚙️ AJUSTES':'⚙️ 设置','🔊 SONIDO':'🔊 声音','Preferencias':'偏好设置','Experiencia en lecciones':'课程体验','Apariencia':'外观','Tus datos':'你的数据','Cuenta':'账户','Idioma de la interfaz':'界面语言','Buscar idioma…':'搜索语言…','Guardar':'保存','Exportar progreso':'导出学习进度','Importar':'导入','CERRAR SESIÓN':'退出登录','La forma gratuita, divertida y eficaz de aprender ingeniería y cálculo':'免费、有趣且高效地学习工程学与微积分','COMIENZA YA':'立即开始','YA TENGO UNA CUENTA':'我已有账户','Probar sin cuenta':'无需账户体验','Ingresar':'登录','Nombre':'姓名','Correo':'电子邮箱','Contraseña':'密码','CREAR CUENTA':'创建账户','REGÍSTRATE':'注册','pendiente =':'斜率 =','🤖 Tutor IA':'🤖 AI 导师','Dame una pista':'给我一个提示','Explícame el concepto':'给我讲讲这个概念','¿Por qué?':'为什么？','Escribe tu duda...':'输入你的问题...','Escribe tu duda…':'输入你的问题…','Pensando…':'思考中…','No puedo conectar con el tutor. Revisa que el proxy del tutor esté corriendo (npm run tutor) y vuelve a intentarlo.':'无法连接到导师。请检查导师代理是否正在运行（npm run tutor），然后重试。','El modelo tardó demasiado en responder. Inténtalo de nuevo.':'模型响应时间过长，请重试。','Demasiadas preguntas seguidas. Espera un momento.':'连续提问过多，请稍等片刻。','El servidor IA rechazó la credencial configurada.':'AI 服务器拒绝了已配置的密钥。','Crea tu perfil':'创建你的个人资料','Volver':'返回','Efectos de sonido':'音效','Música de fondo':'背景音乐','Animaciones':'动画','Modo oscuro':'深色模式','PREDETERMINADO':'系统默认','OSCURO':'深色','CLARO':'浅色'},
  ja:{'🏠 APRENDER':'🏠 学ぶ','🏋️ PRACTICAR':'🏋️ 練習','🛡️ LIGAS':'🛡️ リーグ','🏰 CLANES':'🏰 クラン','🎁 DESAFÍOS':'🎁 チャレンジ','🏆 LOGROS':'🏆 実績','PERFIL':'プロフィール','🛒 TIENDA':'🛒 ショップ','⚙️ AJUSTES':'⚙️ 設定','🔊 SONIDO':'🔊 サウンド','Preferencias':'設定','Experiencia en lecciones':'レッスンの設定','Apariencia':'表示','Tus datos':'あなたのデータ','Cuenta':'アカウント','Idioma de la interfaz':'表示言語','Buscar idioma…':'言語を検索…','Guardar':'保存','Exportar progreso':'学習履歴をエクスポート','Importar':'インポート','CERRAR SESIÓN':'ログアウト','La forma gratuita, divertida y eficaz de aprender ingeniería y cálculo':'工学と微積分を無料で楽しく効果的に学ぶ','COMIENZA YA':'今すぐ始める','YA TENGO UNA CUENTA':'アカウントをお持ちの方','Probar sin cuenta':'アカウントなしで試す','Ingresar':'ログイン','Nombre':'名前','Correo':'メールアドレス','Contraseña':'パスワード','CREAR CUENTA':'アカウントを作成','REGÍSTRATE':'登録'},
  ko:{'🏠 APRENDER':'🏠 학습','🏋️ PRACTICAR':'🏋️ 연습','🛡️ LIGAS':'🛡️ 리그','🏰 CLANES':'🏰 클랜','🎁 DESAFÍOS':'🎁 도전','🏆 LOGROS':'🏆 업적','PERFIL':'프로필','🛒 TIENDA':'🛒 상점','⚙️ AJUSTES':'⚙️ 설정','🔊 SONIDO':'🔊 소리','Preferencias':'설정','Experiencia en lecciones':'학습 경험','Apariencia':'화면 설정','Tus datos':'내 데이터','Cuenta':'계정','Idioma de la interfaz':'인터페이스 언어','Buscar idioma…':'언어 검색…','Guardar':'저장','Exportar progreso':'학습 진행 내보내기','Importar':'가져오기','CERRAR SESIÓN':'로그아웃','La forma gratuita, divertida y eficaz de aprender ingeniería y cálculo':'공학과 미적분을 무료로 재미있고 효과적으로 배우는 방법','COMIENZA YA':'지금 시작하기','YA TENGO UNA CUENTA':'이미 계정이 있어요','Probar sin cuenta':'계정 없이 체험하기','Ingresar':'로그인','Nombre':'이름','Correo':'이메일','Contraseña':'비밀번호','CREAR CUENTA':'계정 만들기','REGÍSTRATE':'가입하기'},
  hi:{'🏠 APRENDER':'🏠 सीखें','🏋️ PRACTICAR':'🏋️ अभ्यास','🛡️ LIGAS':'🛡️ लीग','🏰 CLANES':'🏰 समूह','🎁 DESAFÍOS':'🎁 चुनौतियाँ','🏆 LOGROS':'🏆 उपलब्धियाँ','PERFIL':'प्रोफ़ाइल','🛒 TIENDA':'🛒 दुकान','⚙️ AJUSTES':'⚙️ सेटिंग्स','🔊 SONIDO':'🔊 ध्वनि','Preferencias':'प्राथमिकताएँ','Experiencia en lecciones':'पाठ अनुभव','Apariencia':'दिखावट','Tus datos':'आपका डेटा','Cuenta':'खाता','Idioma de la interfaz':'इंटरफ़ेस भाषा','Buscar idioma…':'भाषा खोजें…','Guardar':'सहेजें','Exportar progreso':'प्रगति निर्यात करें','Importar':'आयात करें','CERRAR SESIÓN':'लॉग आउट','La forma gratuita, divertida y eficaz de aprender ingeniería y cálculo':'इंजीनियरिंग और कैलकुलस सीखने का मुफ़्त, मज़ेदार और प्रभावी तरीका','COMIENZA YA':'अभी शुरू करें','YA TENGO UNA CUENTA':'मेरा खाता पहले से है','Probar sin cuenta':'बिना खाते के आज़माएँ','Ingresar':'लॉग इन करें','Nombre':'नाम','Correo':'ईमेल','Contraseña':'पासवर्ड','CREAR CUENTA':'खाता बनाएँ','REGÍSTRATE':'साइन अप करें','pendiente =':'ढलान =','🤖 Tutor IA':'🤖 एआई ट्यूटर','Dame una pista':'मुझे एक संकेत दीजिए','Explícame el concepto':'अवधारणा समझाइए','¿Por qué?':'क्यों?','Escribe tu duda...':'अपना सवाल लिखें...','Escribe tu duda…':'अपना सवाल लिखें…','Pensando…':'सोच रहा हूँ…','No puedo conectar con el tutor. Revisa que el proxy del tutor esté corriendo (npm run tutor) y vuelve a intentarlo.':'ट्यूटर से कनेक्ट नहीं हो पा रहा। जाँच लें कि ट्यूटर प्रॉक्सी चल रहा है (npm run tutor) और फिर से कोशिश करें।','El modelo tardó demasiado en responder. Inténtalo de nuevo.':'मॉडल को जवाब देने में बहुत समय लगा। कृपया फिर से कोशिश करें।','Demasiadas preguntas seguidas. Espera un momento.':'लगातार बहुत ज़्यादा सवाल। कृपया थोड़ा रुकें।','El servidor IA rechazó la credencial configurada.':'एआई सर्वर ने कॉन्फ़िगर की गई कुंजी अस्वीकार कर दी।','Crea tu perfil':'अपनी प्रोफ़ाइल बनाएँ','Volver':'वापस जाएँ','Efectos de sonido':'ध्वनि प्रभाव','Música de fondo':'पृष्ठभूमि संगीत','Animaciones':'एनिमेशन','Modo oscuro':'डार्क मोड','PREDETERMINADO':'सिस्टम डिफ़ॉल्ट','OSCURO':'गहरा','CLARO':'हल्का'},
  ar:{'🏠 APRENDER':'🏠 تعلّم','🏋️ PRACTICAR':'🏋️ تدرّب','🛡️ LIGAS':'🛡️ الدوريات','🏰 CLANES':'🏰 العشائر','🎁 DESAFÍOS':'🎁 التحديات','🏆 LOGROS':'🏆 الإنجازات','PERFIL':'الملف الشخصي','🛒 TIENDA':'🛒 المتجر','⚙️ AJUSTES':'⚙️ الإعدادات','🔊 SONIDO':'🔊 الصوت','Preferencias':'التفضيلات','Experiencia en lecciones':'تجربة الدروس','Apariencia':'المظهر','Tus datos':'بياناتك','Cuenta':'الحساب','Idioma de la interfaz':'لغة الواجهة','Buscar idioma…':'ابحث عن لغة…','Guardar':'حفظ','Exportar progreso':'تصدير التقدم','Importar':'استيراد','CERRAR SESIÓN':'تسجيل الخروج','La forma gratuita, divertida y eficaz de aprender ingeniería y cálculo':'طريقة مجانية وممتعة وفعّالة لتعلّم الهندسة والتفاضل والتكامل','COMIENZA YA':'ابدأ الآن','YA TENGO UNA CUENTA':'لدي حساب بالفعل','Probar sin cuenta':'جرّب دون حساب','Ingresar':'تسجيل الدخول','Nombre':'الاسم','Correo':'البريد الإلكتروني','Contraseña':'كلمة المرور','CREAR CUENTA':'إنشاء حساب','REGÍSTRATE':'سجّل الآن'},
  id:{'🏠 APRENDER':'🏠 BELAJAR','🏋️ PRACTICAR':'🏋️ LATIHAN','🛡️ LIGAS':'🛡️ LIGA','🏰 CLANES':'🏰 KLAN','🎁 DESAFÍOS':'🎁 TANTANGAN','🏆 LOGROS':'🏆 PENCAPAIAN','PERFIL':'PROFIL','🛒 TIENDA':'🛒 TOKO','⚙️ AJUSTES':'⚙️ PENGATURAN','🔊 SONIDO':'🔊 SUARA','Preferencias':'Preferensi','Experiencia en lecciones':'Pengalaman belajar','Apariencia':'Tampilan','Tus datos':'Datamu','Cuenta':'Akun','Idioma de la interfaz':'Bahasa antarmuka','Buscar idioma…':'Cari bahasa…','Guardar':'Simpan','Exportar progreso':'Ekspor kemajuan','Importar':'Impor','CERRAR SESIÓN':'KELUAR','La forma gratuita, divertida y eficaz de aprender ingeniería y cálculo':'Cara gratis, seru, dan efektif untuk belajar teknik dan kalkulus','COMIENZA YA':'MULAI SEKARANG','YA TENGO UNA CUENTA':'SAYA SUDAH PUNYA AKUN','Probar sin cuenta':'Coba tanpa akun','Ingresar':'Masuk','Nombre':'Nama','Correo':'Email','Contraseña':'Kata sandi','CREAR CUENTA':'BUAT AKUN','REGÍSTRATE':'DAFTAR','pendiente =':'kemiringan =','🤖 Tutor IA':'🤖 Tutor AI','Dame una pista':'Beri aku petunjuk','Explícame el concepto':'Jelaskan konsepnya','¿Por qué?':'Kenapa?','Escribe tu duda...':'Tulis pertanyaanmu...','Escribe tu duda…':'Tulis pertanyaanmu…','Pensando…':'Sedang berpikir…','No puedo conectar con el tutor. Revisa que el proxy del tutor esté corriendo (npm run tutor) y vuelve a intentarlo.':'Tidak bisa terhubung ke tutor. Pastikan proxy tutor sedang berjalan (npm run tutor), lalu coba lagi.','El modelo tardó demasiado en responder. Inténtalo de nuevo.':'Model terlalu lama menjawab. Coba lagi.','Demasiadas preguntas seguidas. Espera un momento.':'Terlalu banyak pertanyaan berturut-turut. Tunggu sebentar.','El servidor IA rechazó la credencial configurada.':'Server AI menolak kunci yang dikonfigurasi.','Crea tu perfil':'Buat profilmu','Volver':'Kembali','Efectos de sonido':'Efek suara','Música de fondo':'Musik latar','Animaciones':'Animasi','Modo oscuro':'Mode gelap','PREDETERMINADO':'BAWAAN SISTEM','OSCURO':'GELAP','CLARO':'TERANG'}
};
const RTL=new Set(['ar','ara','he','heb','fa','fas','ur','urd','ps','pus','yi','yid','sd','snd']);
const TEXT_EXCLUDED='script,style,noscript,canvas,code,pre,kbd,math,mjx-container,.katex,.math,.formula,.equation,[contenteditable="true"],[data-no-translate="true"],.lp-option,.lp-current,.user-name,.player-name,.profile-name,.email';
const TRANSLATABLE_ATTRIBUTES=['placeholder','aria-label','aria-description','aria-placeholder','aria-valuetext','title','alt','value','content'];
const textOriginals=new Map(),textLastWritten=new WeakMap(),attributeOriginals=new WeakMap(),attributeLastWritten=new WeakMap();
let observer=null,activeCode='es',activeEndpoint='',pendingTimer=0;
const remoteBackoff=new Map(),unsupportedTargets=new Set();
const pendingTextNodes=new Set(),pendingAttributes=new Map(),pendingPlainTexts=new Set();
let cache={};
try{cache=JSON.parse(localStorage.getItem('bc_i18n_cache')||'{}')}catch{}
const escRe=t=>t.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
const EN_PATTERNS=Object.entries(EN_TEMPLATES).map(([k,v])=>({re:new RegExp('^'+k.split('${…}').map(escRe).join('(.+?)')+'$'),to:v}));
const fillTemplate=(to,m)=>{let i=0;return to.replace(/\$\{…\}/g,()=>m[++i]??'')};
function englishExtra(source){
  const s=String(source||'').replace(/\s+/g,' ').trim();
  const byRule=ruleTranslate(s);if(byRule)return byRule;
  for(const {re,to} of EN_PATTERNS){const m=re.exec(s);if(m)return fillTemplate(to,m)}
  return '';
}
const clean=s=>String(s||'').replace(/\s+/g,' ').trim();
const baseCode=code=>String(code||'es').split('-')[0].toLowerCase();
const cacheKey=(code,text)=>`${code}:${text}`;
function itemSource(item){
  if(item.kind==='text'){
    const node=item.node,current=node.nodeValue||'',last=textLastWritten.get(node);
    if(last!==undefined&&current===last)return textOriginals.get(node)??current;
    if(!textOriginals.has(node)||current!==last)textOriginals.set(node,current);
    return current;
  }
  const {element,attribute}=item,current=element.getAttribute(attribute)||'';
  let originals=attributeOriginals.get(element);if(!originals){originals=new Map();attributeOriginals.set(element,originals)}
  let lastValues=attributeLastWritten.get(element);if(!lastValues){lastValues=new Map();attributeLastWritten.set(element,lastValues)}
  const last=lastValues.get(attribute);
  if(last!==undefined&&current===last)return originals.get(attribute)??current;
  if(!originals.has(attribute)||current!==last)originals.set(attribute,current);
  return current;
}
function itemCurrent(item){return item.kind==='text'?item.node.nodeValue||'':item.element.getAttribute(item.attribute)||''}
function itemLast(item){return item.kind==='text'?textLastWritten.get(item.node):attributeLastWritten.get(item.element)?.get(item.attribute)}
function writeItem(item,value){
  if(item.kind==='text'){item.node.nodeValue=value;textLastWritten.set(item.node,value)}
  else{item.element.setAttribute(item.attribute,value);markTouched(item);let m=attributeLastWritten.get(item.element);if(!m){m=new Map();attributeLastWritten.set(item.element,m)}m.set(item.attribute,value)}
}
function skipElement(element){return !element||!!element.closest(TEXT_EXCLUDED)}
function shouldSkipText(node){
  const parent=node.parentElement;if(skipElement(parent))return true;
  const value=clean(node.nodeValue);return value.length<2||!/\p{L}/u.test(value);
}
function shouldSkipAttribute(element,attribute){
  if(skipElement(element))return true;
  if(!TRANSLATABLE_ATTRIBUTES.includes(attribute))return true;
  if(attribute==='content'&&!(element.tagName?.toLowerCase()==='meta'&&/^(description|og:description)$/i.test(element.getAttribute('name')||element.getAttribute('property')||'')))return true;
  // No traducir lo que el estudiante ha escrito. Solo `value` de controles que
  // muestran etiquetas estáticas, nunca campos de texto, correo o contraseña.
  if(attribute==='value'){
    const tag=element.tagName?.toLowerCase(),type=(element.getAttribute('type')||'').toLowerCase();
    if(tag!=='input'||!['button','submit','reset'].includes(type))return true;
  }
  const value=clean(element.getAttribute(attribute));return value.length<2||!/\p{L}/u.test(value);
}
function scan(root=document.body){
  if(!root)return [];
  const items=[];
  const addElement=element=>{
    if(element.nodeType!==Node.ELEMENT_NODE||skipElement(element))return;
    for(const attribute of TRANSLATABLE_ATTRIBUTES)if(element.hasAttribute(attribute)&&!shouldSkipAttribute(element,attribute))items.push({kind:'attribute',element,attribute});
  };
  if(root.nodeType===Node.ELEMENT_NODE)addElement(root);
  if(root.nodeType===Node.TEXT_NODE){if(!shouldSkipText(root))items.push({kind:'text',node:root});return items}
  const walker=document.createTreeWalker(root,NodeFilter.SHOW_ALL);
  let node;while((node=walker.nextNode())){
    if(node.nodeType===Node.TEXT_NODE){if(!shouldSkipText(node))items.push({kind:'text',node})}
    else if(node.nodeType===Node.ELEMENT_NODE)addElement(node);
  }
  return items;
}
function localTranslation(source,code=activeCode){
  const base=baseCode(code),dict=BUILTIN[base]||{};return dict[source]||dict[clean(source)]||(base==='en'?(EN_CATALOG[source]||EN_CATALOG[clean(source)]||englishExtra(source)):'')||'';
}
function applyDictionaryItems(items,code=activeCode){
  for(const item of items||[]){
    const source=itemSource(item),translation=localTranslation(source,code);
    if(translation&&translation!==source)writeItem(item,translation);
  }
}
function endpointUrl(path,endpoint=activeEndpoint){return endpoint.replace(/\/$/,'')+path}
function translationAllowed(code=activeCode){
  if(!activeEndpoint||code==='es'||unsupportedTargets.has(code))return false;
  return Date.now()>=(remoteBackoff.get(code)||0);
}
function scheduleFlush(){
  if(pendingTimer||!activeEndpoint||activeCode==='es'||unsupportedTargets.has(activeCode))return;
  const retryAt=remoteBackoff.get(activeCode)||0,delay=retryAt>Date.now()?retryAt-Date.now():100;
  pendingTimer=setTimeout(()=>{pendingTimer=0;flushPending()},Math.max(100,delay));
}
function reportTranslationFailure(error,code=activeCode){
  const unsupported=error?.status===422,loading=error?.status===503;
  if(unsupported){unsupportedTargets.add(code);pendingTextNodes.clear();pendingAttributes.clear();pendingPlainTexts.clear()}
  else remoteBackoff.set(code,Date.now()+(loading?5000:Math.max(15000,(error?.retryAfter||0)*1000,error?.status===429?60000:0)));
  window.dispatchEvent(new CustomEvent('i18n:translationerror',{detail:{code,status:error?.status||0,unsupported,loading,message:error?.message||'translation failed'}}));
}
function queueItems(items){
  if(!activeEndpoint||activeCode==='es'||unsupportedTargets.has(activeCode))return;
  for(const item of items||[]){
    const source=clean(itemSource(item));if(!source||localTranslation(source)||cache[cacheKey(activeCode,source)])continue;
    if(item.kind==='text')pendingTextNodes.add(item.node);
    else{let attrs=pendingAttributes.get(item.element);if(!attrs){attrs=new Set();pendingAttributes.set(item.element,attrs)}attrs.add(item.attribute)}
  }
  scheduleFlush();
}
function queuePlainText(value){
  const source=clean(value);if(!source||!translationAllowed(activeCode)||localTranslation(source,activeCode)||cache[cacheKey(activeCode,source)])return;
  pendingPlainTexts.add(source);scheduleFlush();
}
export const TRANSLATION_CHUNK_CHARS=420;
export function preserveTranslationWhitespace(original,translated){
  const source=String(original??''),result=String(translated??'');
  if(!source.trim())return source;
  const leading=source.match(/^\s*/u)?.[0]||'',trailing=source.match(/\s*$/u)?.[0]||'';
  return `${leading}${result}${trailing}`;
}
export function splitTranslationText(value,maxChars=1000){
  const text=String(value??'');if(text.length<=maxChars)return [text];
  const parts=[];let start=0;
  while(start<text.length){
    let end=Math.min(text.length,start+maxChars);
    if(end<text.length){
      const candidates=[text.lastIndexOf('\n',end-1)+1,text.lastIndexOf('. ',end-1)+1,text.lastIndexOf(' ',end-1)+1];
      const boundary=Math.max(...candidates);
      if(boundary>start+Math.floor(maxChars*.55))end=boundary;
    }
    if(end<=start)end=Math.min(text.length,start+maxChars);
    parts.push(text.slice(start,end));start=end;
  }
  return parts;
}
const CACHE_LIMIT=30000,BATCH_SIZE=8,REQUEST_TIMEOUT_MS=240000,MACHINE_CHUNK=12;
let saveTimer=0;
function persistCache(){
  if(saveTimer)return;
  saveTimer=setTimeout(()=>{
    saveTimer=0;
    for(let attempt=0;attempt<4;attempt++){
      try{
        const keys=Object.keys(cache);if(keys.length>CACHE_LIMIT)for(const key of keys.slice(0,keys.length-CACHE_LIMIT))delete cache[key];
        localStorage.setItem('bc_i18n_cache',JSON.stringify(cache));return;
      }catch{const keys=Object.keys(cache);for(const key of keys.slice(0,Math.ceil(keys.length/2)))delete cache[key]}
    }
  },400);
}
async function postBatch(batchTexts,record,endpoint){
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),REQUEST_TIMEOUT_MS);
  let response;
  try{response=await fetch(endpointUrl('/translate',endpoint),{method:'POST',headers:{'Content-Type':'application/json'},credentials:'same-origin',signal:controller.signal,body:JSON.stringify({texts:batchTexts,target:record.code,target3:record.code3})})}
  catch(error){const wrapped=new Error(error?.name==='AbortError'?'Translation request timed out':(error?.message||'Translation service unavailable'));wrapped.status=0;throw wrapped}
  finally{clearTimeout(timer)}
  if(!response.ok){const error=new Error(`HTTP ${response.status}`);error.status=response.status;error.retryAfter=Number(response.headers?.get?.('retry-after'))||0;throw error}
  const data=await response.json();
  if(!Array.isArray(data.translations)||data.translations.length!==batchTexts.length)throw new Error('Respuesta del traductor no válida');
  return data.translations;
}
// Cada lote correcto se guarda en la caché al instante: si un lote posterior falla, lo ya traducido no se pierde.
async function requestTranslations(texts,code=activeCode,endpoint=activeEndpoint){
  const record=languageRecord(code);if(!record||!endpoint||!texts.length)return [];
  const owners=texts.map(value=>{
    const text=String(value??''),parts=splitTranslationText(text,TRANSLATION_CHUNK_CHARS);
    return {text,parts};
  });
  const needed=[...new Set(owners.flatMap(o=>o.parts).filter(part=>part.trim()&&cache[cacheKey(record.code,part)]===undefined))];
  for(let offset=0;offset<needed.length;offset+=BATCH_SIZE){
    const batch=needed.slice(offset,offset+BATCH_SIZE),translations=await postBatch(batch,record,endpoint);
    batch.forEach((part,j)=>{cache[cacheKey(record.code,part)]=String(translations[j]??part)||part});
    persistCache();
  }
  return owners.map(o=>{
    const joined=o.parts.map(part=>cache[cacheKey(record.code,part)]??part).join('');
    cache[cacheKey(record.code,o.text)]=joined;return joined;
  });
}
async function machineTranslate(items){
  const code=activeCode,endpoint=activeEndpoint;if(!endpoint||!items.length||!translationAllowed(code))return;
  const usable=items.filter(item=>{
    const source=clean(itemSource(item));return source.length>=2&&!localTranslation(source,code);
  });
  if(!usable.length)return;
  // Se traduce y se aplica por tandas pequeñas: la pantalla va cambiando de a poco en lugar de esperar a todo el texto.
  for(let offset=0;offset<usable.length;offset+=MACHINE_CHUNK){
    if(code!==activeCode||endpoint!==activeEndpoint)return;
    const chunk=usable.slice(offset,offset+MACHINE_CHUNK),rawSources=chunk.map(item=>itemSource(item)),sources=rawSources.map(clean);
    try{
      const translated=await requestTranslations(sources,code,endpoint);
      if(code!==activeCode||endpoint!==activeEndpoint)return;
      chunk.forEach((item,index)=>{
        if(!translated[index])return;
        if(item.kind==='text'&&!item.node.isConnected)return;
        if(item.kind==='attribute'&&!item.element.isConnected)return;
        const current=itemCurrent(item),last=itemLast(item),source=sources[index];
        // Ignora diferencias de espacios, pero no sobrescribe contenido que cambió durante la petición.
        if(clean(current)===source||current===last)writeItem(item,preserveTranslationWhitespace(rawSources[index],translated[index]));
      });
      window.dispatchEvent(new CustomEvent('i18n:progress',{detail:{code,remaining:Math.max(0,usable.length-offset-chunk.length)}}));
    }catch(error){
      if(code===activeCode&&endpoint===activeEndpoint){console.warn('[BiblioCode i18n] Partial translation failure:',error.message);reportTranslationFailure(error,code);if(!unsupportedTargets.has(code))queueItems(usable.slice(offset))}
      return;
    }
  }
}
async function translatePlainTexts(texts){
  if(!texts.length)return;
  if(!translationAllowed(activeCode)){if(activeEndpoint&&!unsupportedTargets.has(activeCode)){texts.forEach(text=>pendingPlainTexts.add(text));scheduleFlush()}return;}
  const code=activeCode,endpoint=activeEndpoint;
  try{await requestTranslations(texts,code,endpoint);if(code===activeCode&&endpoint===activeEndpoint)window.dispatchEvent(new CustomEvent('i18n:updated',{detail:{language:code}}))}
  catch(error){if(code===activeCode&&endpoint===activeEndpoint){console.warn('[BiblioCode i18n] Canvas text translation failed:',error.message);reportTranslationFailure(error,code);if(!unsupportedTargets.has(code)){texts.forEach(text=>pendingPlainTexts.add(text));scheduleFlush()}}}
}
async function flushPending(){
  pendingTimer=0;
  const items=[...pendingTextNodes].map(node=>({kind:'text',node}));pendingTextNodes.clear();
  for(const [element,attributes] of pendingAttributes)for(const attribute of attributes)items.push({kind:'attribute',element,attribute});
  pendingAttributes.clear();const plain=[...pendingPlainTexts];pendingPlainTexts.clear();
  await machineTranslate(items);if(activeEndpoint)await translatePlainTexts(plain);
}
function processNewItems(items){applyDictionaryItems(items,activeCode);if(activeEndpoint)queueItems(items)}
function observe(root){
  if(observer)observer.disconnect();if(!root)return;
  observer=new MutationObserver(records=>{
    const items=[];
    for(const record of records){
      if(record.type==='characterData'){
        if(textLastWritten.get(record.target)===record.target.nodeValue)continue;
        if(!shouldSkipText(record.target))items.push({kind:'text',node:record.target});
      }else if(record.type==='attributes'){
        if(attributeLastWritten.get(record.target)?.get(record.attributeName)===record.target.getAttribute(record.attributeName))continue;
        if(!shouldSkipAttribute(record.target,record.attributeName))items.push({kind:'attribute',element:record.target,attribute:record.attributeName});
      }else for(const added of record.addedNodes){
        if(added.nodeType===Node.TEXT_NODE){if(!shouldSkipText(added))items.push({kind:'text',node:added})}
        else if(added.nodeType===Node.ELEMENT_NODE)items.push(...scan(added));
      }
    }
    if(items.length)processNewItems(items);
  });
  observer.observe(root,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:TRANSLATABLE_ATTRIBUTES});
}
function restoreOriginals(){
  for(const [node,source] of textOriginals){if(node.isConnected){node.nodeValue=source;textLastWritten.delete(node)}else textOriginals.delete(node)}
  // WeakMap no es iterable; las traducciones de atributos se restauran cuando el elemento vuelve a cambiar de idioma,
  // usando el registro ligero de elementos tocados.
  for(const [element,attrs] of touchedAttributes){
    if(!element.isConnected){touchedAttributes.delete(element);continue}
    const originals=attributeOriginals.get(element),lasts=attributeLastWritten.get(element);
    for(const attribute of attrs){if(originals?.has(attribute)){element.setAttribute(attribute,originals.get(attribute));lasts?.delete(attribute)}}
  }
}
const touchedAttributes=new Map();
function markTouched(item){if(item.kind!=='attribute')return;let attrs=touchedAttributes.get(item.element);if(!attrs){attrs=new Set();touchedAttributes.set(item.element,attrs)}attrs.add(item.attribute)}
export function preferredLanguage(fallback=''){
  try{const saved=localStorage.getItem('bc_lang');if(saved&&languageRecord(saved))return saved}catch{}
  if(fallback&&languageRecord(fallback))return fallback;
  const nav=baseCode(navigator.language||'es');return languageRecord(nav)?nav:(nav==='en'?'en':'es');
}
let healthTimer=0,serviceState='off';
function emitService(status){serviceState=status;window.dispatchEvent(new CustomEvent('i18n:service',{detail:{status,code:activeCode}}))}
// Consulta /healthz del traductor y avisa si está listo, cargando o caído. Al quedar listo, traduce lo que ya está en pantalla.
function watchService(){
  clearTimeout(healthTimer);
  if(!activeEndpoint||activeCode==='es'){emitService('off');return}
  if(!document.body)return;
  const code=activeCode,endpoint=activeEndpoint;
  const tick=async()=>{
    if(code!==activeCode||endpoint!==activeEndpoint)return;
    let next='down';
    try{const r=await fetch(endpointUrl('/healthz',endpoint),{headers:{Accept:'application/json'}});if(r.ok){const d=await r.json();next=d.status==='ready'?'ready':d.status==='error'?'error':'loading'}}catch{}
    if(code!==activeCode||endpoint!==activeEndpoint)return;
    const wasReady=serviceState==='ready';
    emitService(next);
    if(next==='ready'&&!wasReady){remoteBackoff.delete(code);refreshLanguage()}
    if(next!=='ready')healthTimer=setTimeout(tick,next==='loading'?5000:15000);
  };
  tick();
}
export function applyLanguage(code=preferredLanguage(),{endpoint='',root=document.body,persist=true}={}){
  const record=languageRecord(code)||languageRecord('es');activeCode=record.code;activeEndpoint=String(endpoint||'').trim();unsupportedTargets.delete(record.code);remoteBackoff.delete(record.code);
  document.documentElement.lang=record.code;document.documentElement.dir=RTL.has(record.code)||RTL.has(record.code3)?'rtl':'ltr';
  if(persist){try{localStorage.setItem('bc_lang',record.code)}catch{}}
  if(observer){observer.disconnect();observer=null}if(pendingTimer){clearTimeout(pendingTimer);pendingTimer=0}
  pendingTextNodes.clear();pendingAttributes.clear();pendingPlainTexts.clear();restoreOriginals();
  const observeRoot=root===document.body?document.documentElement:root;
  const items=[...scan(root)];if(root===document.body&&document.head)items.push(...scan(document.head));
  applyDictionaryItems(items,record.code);observe(observeRoot);
  if(activeEndpoint&&record.code!=='es')queueItems(items);
  window.dispatchEvent(new CustomEvent('i18n:languagechange',{detail:{code:record.code,rtl:document.documentElement.dir==='rtl'}}));
  watchService();
  return {code:record.code,name:record.name,rtl:document.documentElement.dir==='rtl',machineTranslation:!!activeEndpoint};
}
export function refreshLanguage(root=document.body){const items=scan(root);if(root===document.body&&document.head)items.push(...scan(document.head));processNewItems(items);}
export function localizedText(value){
  const source=String(value??'');if(!source||activeCode==='es')return source;
  const local=localTranslation(source,activeCode);if(local)return local;
  const hit=cache[cacheKey(activeCode,clean(source))];if(hit)return hit;
  queuePlainText(source);return source;
}
export async function translateTexts(values){
  const code=activeCode,endpoint=activeEndpoint,sources=(values||[]).map(value=>String(value??''));
  if(code==='es')return sources;
  const results=sources.slice(),missing=[];
  sources.forEach((source,index)=>{
    if(!source)return;
    const local=localTranslation(source,code),hit=cache[cacheKey(code,clean(source))];
    if(local)results[index]=local;else if(hit)results[index]=hit;else if(endpoint)missing.push({index,text:clean(source)});
  });
  if(!missing.length||!endpoint)return results;
  if(!translationAllowed(code)){if(!unsupportedTargets.has(code)){missing.forEach(item=>pendingPlainTexts.add(item.text));scheduleFlush()}return results;}
  try{
    const translated=await requestTranslations(missing.map(x=>x.text),code,endpoint);
    if(code!==activeCode||endpoint!==activeEndpoint)return results;
    missing.forEach((item,index)=>{results[item.index]=translated[index]||sources[item.index]});
    return results;
  }catch(error){
    if(code===activeCode&&endpoint===activeEndpoint)reportTranslationFailure(error,code);
    return results.map((value,index)=>value||localTranslation(sources[index],code)||sources[index]);
  }
}
export async function translateText(value){return (await translateTexts([value]))[0]??String(value??'')}
export function translationStatus(){return {language:activeCode,endpoint:activeEndpoint,remoteEnabled:translationAllowed(activeCode),unsupported:unsupportedTargets.has(activeCode),retryAt:remoteBackoff.get(activeCode)||0,builtIn:!!BUILTIN[baseCode(activeCode)],cached:Object.keys(cache).filter(k=>k.startsWith(activeCode+':')).length}}
export function getBuiltinLanguages(){return Object.keys(BUILTIN)}
export function hasBuiltinLanguage(code){return !!BUILTIN[baseCode(code)]}
export function isTranslated(value){
  const source=String(value??'');if(!clean(source)||activeCode==='es')return true;
  return !!(localTranslation(source,activeCode)||cache[cacheKey(activeCode,clean(source))]);
}
