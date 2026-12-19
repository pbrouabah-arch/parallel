import './App.css';
import { useEffect, useRef, useState } from 'react';
import appPackage from '../package.json';

// Vite local previews can also run inside an iframe, so iframe detection alone
// is not enough. Always use sample data during Vite development or on localhost.
const IS_LOCAL_PREVIEW = typeof window !== 'undefined' && (
    import.meta.env.DEV ||
    ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname)
);
// Jira hosts Forge Custom UI in an iframe. Keep bridge requests disabled unless
// the app is outside local preview and running inside that Forge iframe.
const IS_FORGE_CONTEXT = typeof window !== 'undefined' && !IS_LOCAL_PREVIEW && window.self !== window.top;

// Local preview data is kept in the frontend so developers can explore the
// dashboard and project workspace without contacting Jira or the Forge bridge.
const PREVIEW_PROJECTS = [
    { id: 'preview-orbit', key: 'ORBIT', name: 'Orbit product launch', projectTypeKey: 'software' },
    { id: 'preview-atlas', key: 'ATLAS', name: 'Atlas platform', projectTypeKey: 'business' },
];
const PREVIEW_ISSUES = [
    { id: 'preview-issue-1', key: 'ORBIT-12', summary: 'Prepare launch readiness review', issueType: 'Task', status: 'In Progress', assignee: 'Preview User', priority: 'High' },
    { id: 'preview-issue-2', key: 'ORBIT-18', summary: 'Confirm rollout milestones with the team', issueType: 'Story', status: 'To Do', assignee: '', priority: 'Medium' },
];
const PREVIEW_SIMULATIONS = [
    { id: 'sample-1', title: 'Team expansion decision', date: 'Example scenario', status: 'Completed', tone: 'complete' },
    { id: 'sample-2', title: 'Add marketing resources', date: 'Example scenario', status: 'Completed', tone: 'complete' },
    { id: 'sample-3', title: 'Improve testing strategy', date: 'Example scenario', status: 'In progress', tone: 'progress' },
];

const UI_COPY = {
    en: {
        dashboard:'Dashboard', projects:'Projects', simulations:'Simulations', history:'History', settings:'Settings', help:'Help & Support', workspace:'WORKSPACE', search:'Search Jira projects...', notifications:'Notifications', noNotifications:'No new notifications.', profile:'Workspace', preview:'Local preview · sample projects and simulations', historyPreview:'Local preview · no in-memory simulation results are available',
        heroEyebrow:'DECISION SIMULATION FOR JIRA', heroDescription:"Explore how different decisions can shape your project's future.", startSimulation:'Start a Simulation', totalProjects:'Total Projects', connectedProjects:'Connected Jira projects', sampleProjects:'Sample Jira projects', sampleData:'Sample preview data', simulationUnavailable:'Simulation data unavailable', onTrack:'On Track', avgAnalysis:'Avg. Analysis Time', projectsTitle:'Your Jira Projects', projectsLive:'Projects connected to your Jira workspace', projectsSample:'Sample projects for local preview', viewAll:'View all', recentSimulations:'Recent Simulations', scenariosSample:'Sample scenarios · local preview', scenariosLive:'Your latest decision scenarios', noSimulations:'No simulations yet', noSimulationsText:'Completed and in-progress simulations will appear here.', chooseProject:'Choose a Jira project',
        historyTitle:'Simulation History', historyDescription:'Review past Butterfly Moments and compare the futures they explored.', historyBack:'Back to History', comparison:'COMPARISON', nothingHistory:'NOTHING IN HISTORY YET', noCompleted:'No completed simulations', historyEmpty:'Completed simulations will appear here with their project, Butterfly Moment, date, and status. Results are held in memory only and aren’t saved across reloads.', projectUnavailable:'Project name unavailable', momentUnavailable:'Butterfly Moment title unavailable', dateUnavailable:'Date unavailable', statusUnavailable:'Status unavailable', noUniverseDetails:'No result details were included for this universe.',
        settingsTitle:'Settings', settingsIntro:'Personalize your PARALLEL workspace.', language:'Language', appearance:'Appearance', darkMode:'Dark mode', lightMode:'Light mode', notificationsSettings:'Notifications', simulationNotifications:'Simulation completion', updatesNotifications:'Application updates', jiraNotifications:'Jira connection alerts', unavailable:'Unavailable', enabled:'Enabled', disabled:'Disabled', accountPreferences:'Account & Preferences', accountInfo:'Account information', jiraAccount:'Jira account', jiraSite:'Jira site', previewAccount:'Local preview · no Jira account', notAvailable:'Not available', defaultSimulation:'Default simulation preferences', defaultLens:'Default comparison focus', balanced:'Balanced', riskAware:'Risk-aware', opportunityFocused:'Opportunity-focused', futurePreferenceNote:'Saved in this browser. The current app has no simulation flow to apply this preference yet.', resetPreferences:'Reset appearance and language', preferencesReset:'Appearance and language reset to defaults.', jiraConnected:'Connected to Jira', jiraConnecting:'Checking Jira connection…', jiraConnectionError:'Jira connection needs attention', jiraLocal:'Not connected in local preview', privacyTitle:'Privacy & Data', privacyBody:'Jira project and issue information is loaded through the app’s existing Jira integration. Language, appearance, and comparison preferences are stored in this browser. Simulation results are currently memory-only and are not saved across reloads. Support messages are not sent from this app.',
        helpTitle:'Help & Support', helpIntro:'Guidance for using PARALLEL and understanding how your workspace works.', gettingStarted:'Getting Started', stepOne:'Open Projects and choose a Jira project you can access.', stepTwo:'Review the project workspace and its recent Jira issues.', stepThree:'When simulation creation is available, define a Butterfly Moment and explore both universes.', stepFour:'Compare the two outcomes and review completed results in History.', faq:'Frequently Asked Questions', faqButterflyQ:'What is a Butterfly Moment?', faqButterflyA:'A Butterfly Moment is a decision point where one change can lead to meaningfully different project outcomes.', faqUniverseQ:'What are Universe A and Universe B?', faqUniverseA:'They are two alternative futures explored from the same project baseline and decision point.', faqJiraQ:'How does Jira integration work?', faqJiraA:'PARALLEL loads Jira projects and issues using its existing Forge integration and the current Jira user context.', faqSimulationQ:'Are simulations available now?', faqSimulationA:'The current frontend does not yet include simulation creation or result generation. History therefore shows an empty state until a real in-memory result source is connected.', faqDataQ:'Where is my data stored?', faqDataA:'Current simulation results are memory-only. This frontend does not persist simulation history. Language, appearance, and comparison focus are stored in local browser storage.', howWorks:'How PARALLEL Works', baseline:'Baseline', universeA:'Universe A', universeB:'Universe B', simulation:'Simulation', comparisonStep:'Comparison', contactSupport:'Contact Support', supportIntro:'This form can prepare a message, but no message-sending service is connected.', name:'Name', email:'Email', category:'Category', subject:'Subject', message:'Message', categoryBug:'Bug or issue', categoryAccount:'Account or Jira connection', categoryFeedback:'Product feedback', categoryOther:'Other', submitSupport:'Prepare message', supportNotSent:'Your message has not been sent. Copy it and send it through your usual support channel.', about:'About PARALLEL', aboutBody:'PARALLEL is a Jira-integrated decision simulation workspace built to help teams explore how choices can shape a project’s future.', version:'Version', credits:'Team credits', privacyHelp:'Privacy & Data', contactNotSent:'This app does not send support messages.',
        chooseLanguage:'Select language', projectKey:'Jira project key', issuesReturned:'Issues returned (up to 50)', jiraIssues:'Jira Issues', loading:'Loading…', retry:'Try again', noJiraIssues:'No Jira issues were returned for this project.', noProjects:'No Jira projects available', noProjectsText:'No projects were returned for this Jira account.', noSearchResults:'No projects found', trySearch:'Try another project name or Jira key.', projectType:'Jira project', sampleProject:'Sample project', backProjects:'Back to Projects', connected:'Connected to Jira', previewData:'Preview data is sample data', viewFutures:'Compare futures',
    },
    fr: {
        dashboard:'Tableau de bord', projects:'Projets', simulations:'Simulations', history:'Historique', settings:'Paramètres', help:'Aide et assistance', workspace:'ESPACE DE TRAVAIL', search:'Rechercher des projets Jira…', notifications:'Notifications', profile:'Espace de travail', preview:'Aperçu local · projets et simulations d’exemple', historyPreview:'Aperçu local · aucun résultat de simulation en mémoire',
        heroEyebrow:'SIMULATION DE DÉCISION POUR JIRA', heroDescription:'Découvrez comment différentes décisions peuvent façonner l’avenir de votre projet.', startSimulation:'Démarrer une simulation', totalProjects:'Projets au total', connectedProjects:'Projets Jira connectés', sampleProjects:'Projets Jira d’exemple', sampleData:'Données d’aperçu', simulationUnavailable:'Données de simulation indisponibles', onTrack:'Dans les temps', avgAnalysis:'Temps moyen d’analyse', projectsTitle:'Vos projets Jira', projectsLive:'Projets connectés à votre espace Jira', projectsSample:'Projets d’exemple pour l’aperçu local', viewAll:'Tout afficher', recentSimulations:'Simulations récentes', scenariosSample:'Scénarios d’exemple · aperçu local', scenariosLive:'Vos derniers scénarios de décision', noSimulations:'Aucune simulation', noSimulationsText:'Les simulations terminées et en cours apparaîtront ici.', chooseProject:'Choisir un projet Jira',
        historyTitle:'Historique des simulations', historyDescription:'Consultez les moments charnières et comparez les futurs explorés.', historyBack:'Retour à l’historique', comparison:'COMPARAISON', nothingHistory:'AUCUN HISTORIQUE POUR LE MOMENT', noCompleted:'Aucune simulation terminée', historyEmpty:'Les simulations terminées apparaîtront ici avec leur projet, leur moment charnière, leur date et leur statut. Les résultats sont uniquement en mémoire et ne sont pas conservés après rechargement.', projectUnavailable:'Nom du projet indisponible', momentUnavailable:'Titre du moment charnière indisponible', dateUnavailable:'Date indisponible', statusUnavailable:'Statut indisponible', noUniverseDetails:'Aucun détail de résultat pour cet univers.',
        settingsTitle:'Paramètres', settingsIntro:'Personnalisez votre espace PARALLEL.', language:'Langue', appearance:'Apparence', darkMode:'Mode sombre', lightMode:'Mode clair', notificationsSettings:'Notifications', simulationNotifications:'Fin de simulation', updatesNotifications:'Mises à jour de l’application', jiraNotifications:'Alertes de connexion Jira', unavailable:'Indisponible', enabled:'Activé', disabled:'Désactivé', accountPreferences:'Compte et préférences', accountInfo:'Informations du compte', jiraAccount:'Compte Jira', jiraSite:'Site Jira', previewAccount:'Aperçu local · aucun compte Jira', notAvailable:'Indisponible', defaultSimulation:'Préférences de simulation par défaut', defaultLens:'Axe de comparaison par défaut', balanced:'Équilibré', riskAware:'Axé sur les risques', opportunityFocused:'Axé sur les opportunités', futurePreferenceNote:'Enregistré dans ce navigateur. L’application ne dispose pas encore d’un flux de simulation pour appliquer cette préférence.', resetPreferences:'Réinitialiser l’apparence et la langue', preferencesReset:'L’apparence et la langue ont été réinitialisées.', jiraConnected:'Connecté à Jira', jiraConnecting:'Vérification de la connexion Jira…', jiraConnectionError:'La connexion Jira nécessite une attention', jiraLocal:'Non connecté dans l’aperçu local', privacyTitle:'Confidentialité et données', privacyBody:'Les informations des projets et des tickets Jira sont chargées via l’intégration Jira existante. La langue, l’apparence et l’axe de comparaison sont enregistrés dans ce navigateur. Les résultats de simulation sont uniquement en mémoire et ne sont pas conservés après rechargement. Les messages d’assistance ne sont pas envoyés par cette application.',
        helpTitle:'Aide et assistance', helpIntro:'Conseils pour utiliser PARALLEL et comprendre votre espace de travail.', gettingStarted:'Premiers pas', stepOne:'Ouvrez Projets et choisissez un projet Jira auquel vous avez accès.', stepTwo:'Consultez l’espace du projet et ses tickets Jira récents.', stepThree:'Lorsque la création de simulations sera disponible, définissez un moment charnière et explorez les deux univers.', stepFour:'Comparez les deux résultats et consultez les résultats terminés dans Historique.', faq:'Questions fréquentes', faqButterflyQ:'Qu’est-ce qu’un moment charnière ?', faqButterflyA:'Un moment charnière est un point de décision où un changement peut produire des résultats de projet sensiblement différents.', faqUniverseQ:'Que sont les univers A et B ?', faqUniverseA:'Ce sont deux futurs alternatifs explorés à partir du même état initial et du même point de décision.', faqJiraQ:'Comment fonctionne l’intégration Jira ?', faqJiraA:'PARALLEL charge les projets et tickets Jira via son intégration Forge existante et le contexte de l’utilisateur Jira.', faqSimulationQ:'Les simulations sont-elles disponibles ?', faqSimulationA:'Le frontend actuel ne comprend pas encore la création de simulations ni la génération de résultats. L’historique reste vide jusqu’à la connexion d’une véritable source de résultats en mémoire.', faqDataQ:'Où mes données sont-elles stockées ?', faqDataA:'Les résultats de simulation actuels sont uniquement en mémoire. Ce frontend ne conserve pas l’historique des simulations. La langue, l’apparence et l’axe de comparaison sont enregistrés dans le stockage local du navigateur.', howWorks:'Fonctionnement de PARALLEL', baseline:'État initial', universeA:'Univers A', universeB:'Univers B', simulation:'Simulation', comparisonStep:'Comparaison', contactSupport:'Contacter l’assistance', supportIntro:'Ce formulaire prépare un message, mais aucun service d’envoi n’est connecté.', name:'Nom', email:'E-mail', category:'Catégorie', subject:'Objet', message:'Message', categoryBug:'Problème technique', categoryAccount:'Compte ou connexion Jira', categoryFeedback:'Retour produit', categoryOther:'Autre', submitSupport:'Préparer le message', supportNotSent:'Votre message n’a pas été envoyé. Copiez-le et envoyez-le via votre canal d’assistance habituel.', about:'À propos de PARALLEL', aboutBody:'PARALLEL est un espace de simulation de décisions intégré à Jira, conçu pour aider les équipes à explorer comment leurs choix peuvent façonner l’avenir d’un projet.', version:'Version', credits:'Équipe', contactNotSent:'Cette application n’envoie pas de messages d’assistance.',
        chooseLanguage:'Choisir la langue', projectKey:'Clé du projet Jira', issuesReturned:'Tickets retournés (jusqu’à 50)', jiraIssues:'Tickets Jira', loading:'Chargement…', retry:'Réessayer', noJiraIssues:'Aucun ticket Jira retourné pour ce projet.', noProjects:'Aucun projet Jira disponible', noProjectsText:'Aucun projet retourné pour ce compte Jira.', noSearchResults:'Aucun projet trouvé', trySearch:'Essayez un autre nom ou une autre clé Jira.', projectType:'Projet Jira', sampleProject:'Projet d’exemple', backProjects:'Retour aux projets', connected:'Connecté à Jira', previewData:'Les données d’aperçu sont des exemples', viewFutures:'Comparer les futurs',
    },
    ar: {
        dashboard:'لوحة المعلومات', projects:'المشاريع', simulations:'المحاكاة', history:'السجل', settings:'الإعدادات', help:'المساعدة والدعم', workspace:'مساحة العمل', search:'ابحث عن مشاريع Jira…', notifications:'الإشعارات', profile:'مساحة العمل', preview:'معاينة محلية · مشاريع ومحاكاة تجريبية', historyPreview:'معاينة محلية · لا توجد نتائج محاكاة في الذاكرة',
        heroEyebrow:'محاكاة القرارات لـ Jira', heroDescription:'استكشف كيف يمكن للقرارات المختلفة أن تشكّل مستقبل مشروعك.', startSimulation:'ابدأ محاكاة', totalProjects:'إجمالي المشاريع', connectedProjects:'مشاريع Jira المتصلة', sampleProjects:'مشاريع Jira تجريبية', sampleData:'بيانات معاينة تجريبية', simulationUnavailable:'بيانات المحاكاة غير متاحة', onTrack:'على المسار', avgAnalysis:'متوسط وقت التحليل', projectsTitle:'مشاريع Jira الخاصة بك', projectsLive:'المشاريع المتصلة بمساحة Jira الخاصة بك', projectsSample:'مشاريع تجريبية للمعاينة المحلية', viewAll:'عرض الكل', recentSimulations:'المحاكاة الأخيرة', scenariosSample:'سيناريوهات تجريبية · معاينة محلية', scenariosLive:'أحدث سيناريوهات القرار لديك', noSimulations:'لا توجد محاكاة بعد', noSimulationsText:'ستظهر المحاكاة المكتملة والجارية هنا.', chooseProject:'اختر مشروع Jira',
        historyTitle:'سجل المحاكاة', historyDescription:'راجع لحظات القرار السابقة وقارن بين المستقبلين اللذين تم استكشافهما.', historyBack:'العودة إلى السجل', comparison:'مقارنة', nothingHistory:'لا يوجد سجل بعد', noCompleted:'لا توجد محاكاة مكتملة', historyEmpty:'ستظهر المحاكاة المكتملة هنا مع المشروع وعنوان لحظة القرار والتاريخ والحالة. تُحفظ النتائج في الذاكرة فقط ولا تبقى بعد إعادة التحميل.', projectUnavailable:'اسم المشروع غير متاح', momentUnavailable:'عنوان لحظة القرار غير متاح', dateUnavailable:'التاريخ غير متاح', statusUnavailable:'الحالة غير متاحة', noUniverseDetails:'لا توجد تفاصيل نتائج لهذا الكون.',
        settingsTitle:'الإعدادات', settingsIntro:'خصّص مساحة PARALLEL الخاصة بك.', language:'اللغة', appearance:'المظهر', darkMode:'الوضع الداكن', lightMode:'الوضع الفاتح', notificationsSettings:'الإشعارات', simulationNotifications:'اكتمال المحاكاة', updatesNotifications:'تحديثات التطبيق', jiraNotifications:'تنبيهات اتصال Jira', unavailable:'غير متاح', enabled:'مفعّل', disabled:'متوقف', accountPreferences:'الحساب والتفضيلات', accountInfo:'معلومات الحساب', jiraAccount:'حساب Jira', jiraSite:'موقع Jira', previewAccount:'معاينة محلية · لا يوجد حساب Jira', notAvailable:'غير متاح', defaultSimulation:'تفضيلات المحاكاة الافتراضية', defaultLens:'محور المقارنة الافتراضي', balanced:'متوازن', riskAware:'يركّز على المخاطر', opportunityFocused:'يركّز على الفرص', futurePreferenceNote:'يُحفظ هذا الخيار في هذا المتصفح. لا يتضمن التطبيق حاليًا تدفق محاكاة لتطبيقه بعد.', resetPreferences:'إعادة ضبط المظهر واللغة', preferencesReset:'تمت إعادة ضبط المظهر واللغة إلى الإعدادات الافتراضية.', jiraConnected:'متصل بـ Jira', jiraConnecting:'جارٍ التحقق من اتصال Jira…', jiraConnectionError:'يتطلب اتصال Jira الانتباه', jiraLocal:'غير متصل في المعاينة المحلية', privacyTitle:'الخصوصية والبيانات', privacyBody:'تُحمّل معلومات مشاريع Jira والمهام عبر تكامل Jira الحالي. تُحفظ اللغة والمظهر ومحور المقارنة في هذا المتصفح. نتائج المحاكاة موجودة في الذاكرة فقط ولا تُحفظ بعد إعادة التحميل. لا تُرسل رسائل الدعم من هذا التطبيق.',
        helpTitle:'المساعدة والدعم', helpIntro:'إرشادات لاستخدام PARALLEL وفهم مساحة العمل.', gettingStarted:'البدء', stepOne:'افتح المشاريع واختر مشروع Jira لديك صلاحية الوصول إليه.', stepTwo:'راجع مساحة المشروع وأحدث مهام Jira.', stepThree:'عند توفر إنشاء المحاكاة، حدّد لحظة قرار واستكشف الكونين.', stepFour:'قارن النتيجتين وراجع النتائج المكتملة في السجل.', faq:'الأسئلة الشائعة', faqButterflyQ:'ما هي لحظة القرار؟', faqButterflyA:'لحظة القرار هي نقطة يمكن أن يؤدي فيها تغيير واحد إلى نتائج مختلفة بوضوح للمشروع.', faqUniverseQ:'ما الكونان A وB؟', faqUniverseA:'هما مستقبلان بديلان يتم استكشافهما انطلاقًا من خط الأساس ونقطة القرار نفسيهما.', faqJiraQ:'كيف يعمل تكامل Jira؟', faqJiraA:'يحمّل PARALLEL مشاريع Jira ومهامها عبر تكامل Forge الحالي وسياق مستخدم Jira الحالي.', faqSimulationQ:'هل المحاكاة متاحة الآن؟', faqSimulationA:'لا يتضمن الواجهة الحالية إنشاء المحاكاة أو توليد النتائج بعد. لذلك يبقى السجل فارغًا حتى ربط مصدر حقيقي لنتائج الذاكرة.', faqDataQ:'أين تُخزّن بياناتي؟', faqDataA:'نتائج المحاكاة الحالية موجودة في الذاكرة فقط. لا تحفظ هذه الواجهة سجل المحاكاة. تُحفظ اللغة والمظهر ومحور المقارنة في تخزين المتصفح المحلي.', howWorks:'كيف يعمل PARALLEL', baseline:'خط الأساس', universeA:'الكون A', universeB:'الكون B', simulation:'المحاكاة', comparisonStep:'المقارنة', contactSupport:'التواصل مع الدعم', supportIntro:'يمكن لهذا النموذج إعداد رسالة، لكن لا توجد خدمة إرسال متصلة.', name:'الاسم', email:'البريد الإلكتروني', category:'الفئة', subject:'الموضوع', message:'الرسالة', categoryBug:'مشكلة تقنية', categoryAccount:'الحساب أو اتصال Jira', categoryFeedback:'ملاحظات المنتج', categoryOther:'أخرى', submitSupport:'إعداد الرسالة', supportNotSent:'لم تُرسل رسالتك. انسخها وأرسلها عبر قناة الدعم المعتادة.', about:'حول PARALLEL', aboutBody:'PARALLEL مساحة لمحاكاة القرارات متكاملة مع Jira، تساعد الفرق على استكشاف كيف يمكن للاختيارات أن تشكّل مستقبل المشروع.', version:'الإصدار', credits:'الفريق', contactNotSent:'لا يرسل هذا التطبيق رسائل الدعم.',
        chooseLanguage:'اختر اللغة', projectKey:'مفتاح مشروع Jira', issuesReturned:'المهام المسترجعة (حتى 50)', jiraIssues:'مهام Jira', loading:'جارٍ التحميل…', retry:'إعادة المحاولة', noJiraIssues:'لم يتم إرجاع مهام Jira لهذا المشروع.', noProjects:'لا توجد مشاريع Jira متاحة', noProjectsText:'لم يتم إرجاع مشاريع لحساب Jira هذا.', noSearchResults:'لم يتم العثور على مشاريع', trySearch:'جرّب اسم مشروع أو مفتاح Jira آخر.', projectType:'مشروع Jira', sampleProject:'مشروع تجريبي', backProjects:'العودة إلى المشاريع', connected:'متصل بـ Jira', previewData:'بيانات المعاينة تجريبية', viewFutures:'قارن المستقبلين',
    },
};

function readPreference(key, fallback) {
    try {
        return typeof window !== 'undefined' ? window.localStorage.getItem(key) || fallback : fallback;
    } catch {
        return fallback;
    }
}

function PreferenceRow({ title, detail, unavailable = false, checked = false, onChange }) {
    return <div className="preference-row"><div><strong>{title}</strong><small>{detail}</small></div>{unavailable ? <span className="unavailable-pill">Unavailable</span> : <label className="switch-control"><input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} /><span className="switch-track" /><span className="sr-only">{title}</span></label>}</div>;
}

function ConnectionStatus({ loading, error, local, t }) {
    const message = loading ? t('jiraConnecting') : error ? t('jiraConnectionError') : local ? t('jiraLocal') : t('jiraConnected');
    const state = loading ? 'checking' : error ? 'attention' : local ? 'preview' : 'connected';
    return <div className={`connection-state ${state}`} role={error ? 'alert' : 'status'}><i />{message}</div>;
}

function NavIcon({ name }) {
    const paths = {
        Dashboard: <><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z" /><path d="M9 21v-7h6v7" /></>,
        Projects: <><path d="M3 6.5A1.5 1.5 0 0 1 4.5 5H9l2 2h8.5A1.5 1.5 0 0 1 21 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5z" /></>,
        Simulations: <><circle cx="5" cy="6" r="3" /><path d="M12 6h5a2 2 0 0 1 2 2v7" /><path d="m15 9-3-3 3-3" /><circle cx="19" cy="18" r="3" /><path d="M12 18H7a2 2 0 0 1-2-2V9" /><path d="m9 15 3 3-3 3" /></>,
        Settings: <><path d="M10 5H3" /><path d="M12 19H3" /><path d="M14 3v4" /><path d="M16 17v4" /><path d="M21 12h-9" /><path d="M21 19h-5" /><path d="M21 5h-7" /><path d="M8 10v4" /><path d="M8 12H3" /></>,
        'Help & Support': <><circle cx="12" cy="12" r="9" /><path d="M9.7 9a2.4 2.4 0 1 1 4.2 1.6c-1.2 1.1-1.9 1.5-1.9 3" /><path d="M12 17h.01" /></>,
    };
    return <svg className="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}

function simulationProjectName(simulation) {
    return simulation?.projectName || simulation?.project?.name || 'Project name unavailable';
}

function simulationMomentTitle(simulation) {
    return simulation?.butterflyMomentTitle || simulation?.butterflyMoment?.title || simulation?.title || 'Butterfly Moment title unavailable';
}

function simulationDate(simulation) {
    const value = simulation?.completedAt || simulation?.createdAt || simulation?.date;
    if (!value) return 'Date unavailable';
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? String(value) : parsed.toLocaleString();
}

function simulationUniverse(simulation, name) {
    const results = simulation?.results || simulation;
    return results?.[`universe${name}`] || results?.universes?.[name] || results?.universes?.[`universe${name}`] || null;
}

function SimulationResultContent({ value }) {
    if (value == null) return <p className="history-detail-missing">No result details were included for this universe.</p>;
    if (typeof value === 'string' || typeof value === 'number') return <p>{String(value)}</p>;
    if (Array.isArray(value)) return <ul>{value.map((item, index) => <li key={index}>{typeof item === 'string' ? item : JSON.stringify(item)}</li>)}</ul>;
    const entries = Object.entries(value).filter(([, item]) => item != null && typeof item !== 'object');
    if (entries.length) return <dl>{entries.map(([label, item]) => <div key={label}><dt>{label.replace(/([A-Z])/g, ' $1')}</dt><dd>{Array.isArray(item) ? <ul>{item.map((change, index) => <li key={index}>{String(change)}</li>)}</ul> : item && typeof item === 'object' ? JSON.stringify(item) : String(item)}</dd></div>)}</dl>;
    return <pre>{JSON.stringify(value, null, 2)}</pre>;
}

const PARALLEL_LOGO = 'data:image/png;base64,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';

function SimulationManager({ records, selectedSimulation, setSelectedSimulation, query, setQuery, filter, setFilter, onAdd }) {
    const visibleRecords = records.filter((simulation) => {
        const title = simulation.title || simulationMomentTitle(simulation);
        const projectName = simulation.projectName || simulationProjectName(simulation);
        const normalizedStatus = String(simulation.status || '').toLowerCase().replace(/\s+/g, ' ');
        const matchesText = (title + ' ' + projectName + ' ' + (simulation.projectKey || '')).toLowerCase().includes(query.trim().toLowerCase());
        const matchesStatus = filter === 'All' || (filter === 'Completed' ? normalizedStatus === 'completed' : normalizedStatus === 'in progress' || normalizedStatus === 'in-progress');
        return matchesText && matchesStatus;
    });
    const projectName = (simulation) => simulation.projectName || simulationProjectName(simulation);
    const projectKey = (simulation) => simulation.projectKey || simulation.project?.key || 'Key unavailable';
    const title = (simulation) => simulation.title || simulationMomentTitle(simulation);
    const universe = (simulation, label) => simulation[label === 'A' ? 'universeA' : 'universeB'] || simulationUniverse(simulation, label);

    return <section className="simulations-page" aria-labelledby="simulations-title">
        {selectedSimulation ? <>
            <button type="button" className="back-button simulations-back" onClick={() => setSelectedSimulation(null)}>← <span>Back to all simulations</span></button>
            <div className="simulation-detail-title"><div><p className="eyebrow">{selectedSimulation.sample ? 'SAMPLE SIMULATION · LOCAL PREVIEW' : 'SIMULATION DETAILS'}</p><h1>{title(selectedSimulation)}</h1><p>{projectName(selectedSimulation)} · {projectKey(selectedSimulation)} · {selectedSimulation.createdAt || simulationDate(selectedSimulation)}</p></div><span className="record-status">{selectedSimulation.status || 'Status unavailable'}</span></div>
            <article className="simulation-moment-card"><p className="eyebrow">BUTTERFLY MOMENT</p><h2>{selectedSimulation.butterflyMoment || title(selectedSimulation)}</h2><p>{selectedSimulation.sample ? 'Illustrative preview decision only. This is not a saved or generated simulation result.' : 'Decision point recorded with this in-memory simulation.'}</p></article>
            <div className="universe-comparison" aria-label="Universe comparison">{['A', 'B'].map((label) => <article className={'universe-card universe-' + label.toLowerCase()} key={label}><div className="universe-card-heading"><span className="universe-symbol">{label === 'A' ? '◈' : '✧'}</span><div><p>{selectedSimulation.sample ? 'SAMPLE OUTCOME' : 'RECORDED OUTCOME'}</p><h3>Universe {label}</h3></div></div><SimulationResultContent value={universe(selectedSimulation, label)} /></article>)}</div>
            {selectedSimulation.sample && <p className="sample-disclaimer">Sample data for local preview · results are not saved between refreshes.</p>}
        </> : <>
            <div className="simulations-page-heading"><div><p className="eyebrow">YOUR WORKSPACE</p><h1 id="simulations-title">All Simulations</h1><p>Find, review, and compare simulations across your Jira projects.</p></div><button type="button" className="primary-button" onClick={onAdd}>＋ Add Simulation</button></div>
            <div className="simulation-toolbar"><label className="simulation-search"><span aria-hidden="true">⌕</span><span className="sr-only">Search simulations by title or project</span><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search by simulation or project…" /></label><div className="simulation-filters" role="group" aria-label="Filter simulations">{['All', 'Completed', 'In Progress'].map((name) => <button type="button" key={name} className={filter === name ? 'active' : ''} aria-pressed={filter === name} onClick={() => setFilter(name)}>{name}</button>)}</div></div>
            {visibleRecords.length ? <div className="simulation-table-wrap"><div className="simulation-table-head"><span>Simulation</span><span>Jira project</span><span>Created</span><span>Status</span><span /></div><div className="simulation-table">{visibleRecords.map((simulation, index) => <article className="simulation-record" key={simulation.id || title(simulation) + '-' + index}><div className="simulation-record-name"><span className="record-mark">✦</span><div><strong>{title(simulation)}</strong>{simulation.sample && <small>Sample data</small>}</div></div><div className="simulation-project-cell"><strong>{projectName(simulation)}</strong><small>{projectKey(simulation)}</small></div><time>{simulation.createdAt || simulationDate(simulation)}</time><span className="record-status">{simulation.status || 'Status unavailable'}</span><button type="button" className="history-open" onClick={() => setSelectedSimulation(simulation)}>View details <span aria-hidden="true">→</span></button></article>)}</div><p className="sample-disclaimer">{records.some((item) => item.sample) ? 'Local preview examples are sample data and are not saved.' : 'Simulation records are held in memory only and are not permanently saved.'}</p></div> : <div className="simulations-empty-state"><span className="history-empty-icon" aria-hidden="true">◷</span><p className="eyebrow">{records.length ? 'NO MATCHES' : 'A NEW PATH STARTS HERE'}</p><h2>{records.length ? 'No simulations match these filters' : 'No simulations available yet'}</h2><p>{records.length ? 'Try a different title, project name, or status filter.' : 'When simulation results are available in this session, they will appear here. Nothing is saved permanently yet.'}</p>{!records.length && <button type="button" className="primary-button" onClick={onAdd}>Add Simulation <span aria-hidden="true">→</span></button>}</div>}
        </>}
    </section>;
}

const createSimulationDraft = () => ({
    projectKey: '',
    butterflyMoment: { title: '', description: '', importance: '' },
    universes: {
        A: { description: '', changes: [] },
        B: { description: '', changes: [] },
    },
});

function validateScenarioChanges(scenario, issues, label) {
    if (!Array.isArray(scenario.changes) || scenario.changes.length === 0) {
        return `Add at least one supported change to Universe ${label}.`;
    }

    for (const change of scenario.changes) {
        if (change.targetType === 'project') {
            const teamSize = Number(change.value);
            if (!String(change.value ?? '').trim() || change.field !== 'teamSize' || !Number.isInteger(teamSize) || teamSize < 0) {
                return `Enter a non-negative whole-number team size for Universe ${label}.`;
            }
            continue;
        }

        if (change.targetType !== 'issue' || !ISSUE_CHANGE_FIELDS.some((field) => field.value === change.field)) {
            return `Choose a supported Jira issue field for Universe ${label}.`;
        }
        if (!change.issueKey || !issues.some((issue) => issue.key === change.issueKey)) {
            return `Select an available Jira issue for each Universe ${label} issue change.`;
        }
        if (change.field === 'status' && !String(change.value || '').trim()) {
            return `Choose a status for each Universe ${label} status change.`;
        }
    }
    return '';
}

function createSimulationPayload(project, draft, issues) {
    const validationError = validateScenarioChanges(draft.universes.A, issues, 'A')
        || validateScenarioChanges(draft.universes.B, issues, 'B');
    if (validationError) return { error: validationError };
    if (!project?.key) return { error: 'Select a Jira project before running the simulation.' };

    const scenarioPayload = (label) => ({
        title: `Universe ${label}`,
        description: draft.universes[label].description.trim(),
        changes: draft.universes[label].changes.map((change) => ({
            targetType: change.targetType,
            field: change.field,
            value: change.targetType === 'project'
                ? Number(change.value)
                : change.field === 'assignee' && !String(change.value || '').trim()
                    ? null
                    : String(change.value || '').trim() || null,
            ...(change.targetType === 'issue' ? { issueKey: change.issueKey } : {}),
        })),
    });

    const { title, description, importance } = draft.butterflyMoment;
    if (![title, description, importance].every((value) => typeof value === 'string' && value.trim())) {
        return { error: 'Complete the Butterfly Moment title, description, and reason before running.' };
    }

    return {
        payload: {
            projectKey: project.key,
            butterflyMoment: {
                title: title.trim(),
                description: description.trim(),
                reason: importance.trim(),
                scenarios: {
                    A: scenarioPayload('A'),
                    B: scenarioPayload('B'),
                },
            },
        },
    };
}

function SimulationSetupFrame({ project, step, children }) {
    const steps = ['Butterfly Moment', 'Universes A & B', 'Review & Run'];
    return <section className="create-moment-page simulation-setup-page" aria-labelledby="create-simulation-title">
        <header className="create-moment-header"><h1 id="create-simulation-title">Create Simulation</h1><span className="create-project-context">{project.name} · {project.key}</span></header>
        <ol className="simulation-stepper" aria-label="Simulation setup steps">
            {steps.map((label, index) => {
                const number = index + 1;
                const complete = number < step;
                return <li key={label} className={number === step ? 'active' : complete ? 'complete' : 'upcoming'} aria-current={number === step ? 'step' : undefined}><span className="step-number">{complete ? '✓' : number}</span><span>{label}</span></li>;
            })}
        </ol>
        {children}
    </section>;
}

function ButterflyMomentScreen({ project, values, setValues, onBack, onNext }) {
    const [attemptedContinue, setAttemptedContinue] = useState(false);
    const [readyMessage, setReadyMessage] = useState('');
    const fields = [
        { key: 'title', label: 'Moment Title', max: 100, placeholder: 'e.g. Expanding the development team', icon: '✦', multiline: false },
        { key: 'description', label: 'Decision Description', max: 500, placeholder: 'Describe the decision you want to explore…', icon: '▤', multiline: true },
        { key: 'importance', label: 'Why does this decision matter?', max: 500, placeholder: 'What makes this decision important for your project?', icon: '?', multiline: true },
    ];
    const valid = fields.every((field) => values[field.key].trim().length > 0);
    const submit = (event) => {
        event.preventDefault();
        setAttemptedContinue(true);
        if (valid) onNext();
        else setReadyMessage('');
    };

    return <SimulationSetupFrame project={project} step={1}>
        <div className="moment-form-card">
            <section className="moment-hero"><div className="moment-hero-copy"><span className="step-tag">STEP 01</span><h2>Define your<br /><span>Butterfly Moment</span></h2><p>Every great change starts with one decision. What moment could shape your project's future?</p></div><div className="moment-butterfly-art" role="img" aria-label="Glowing butterfly in a purple cosmic landscape" /></section>
            <form className="moment-form" noValidate onSubmit={submit}>
                {fields.map((field) => {
                    const value = values[field.key];
                    const invalid = attemptedContinue && !value.trim();
                    const Input = field.multiline ? 'textarea' : 'input';
                    return <div className="moment-field" key={field.key}><label htmlFor={'moment-' + field.key}><span className="moment-field-icon" aria-hidden="true">{field.icon}</span><span>{field.label} <b aria-hidden="true">*</b></span></label><div className={'moment-input-wrap' + (field.multiline ? ' is-textarea' : '') + (invalid ? ' has-error' : '')}><Input id={'moment-' + field.key} name={field.key} required maxLength={field.max} value={value} placeholder={field.placeholder} aria-invalid={invalid} aria-describedby={'moment-count-' + field.key + (invalid ? ' moment-error-' + field.key : '')} onChange={(event) => { const nextValue = event.target.value; setValues((current) => ({ ...current, [field.key]: nextValue })); setReadyMessage(''); }} />{invalid && <span className="moment-field-error" id={'moment-error-' + field.key}>Please enter {field.label.toLowerCase()}.</span>}<span className="moment-character-count" id={'moment-count-' + field.key}>{value.length} / {field.max}</span></div></div>;
                })}
                <div className="moment-form-footer"><p><span aria-hidden="true">ⓘ</span>You can configure two possible futures next.</p><button className="next-step-button" type="submit">Next: Universes <span aria-hidden="true">→</span></button></div>
                {readyMessage && <p className="moment-ready-message" role="status">{readyMessage}</p>}
                {attemptedContinue && !valid && <p className="moment-validation-message" role="alert">Complete all three required fields to continue.</p>}
            </form>
        </div>
        <div className="moment-page-actions"><button type="button" className="moment-back-button" onClick={onBack}><span aria-hidden="true">←</span> Back</button><button type="button" className="moment-continue-button" onClick={submit}>Next: Universes <span aria-hidden="true">→</span></button></div>
    </SimulationSetupFrame>;
}

const ISSUE_CHANGE_FIELDS = [
    { value: 'summary', label: 'Summary' },
    { value: 'status', label: 'Status' },
    { value: 'assignee', label: 'Assignee' },
    { value: 'priority', label: 'Priority' },
    { value: 'dueDate', label: 'Due date' },
];
const STATUS_CHANGE_OPTIONS = ['To Do', 'In Progress', 'Done', 'Resolved', 'Closed'];

function BaselineContextPanel({ project, issueState, onRetry }) {
    const issues = issueState.issues || [];
    const assignees = [...new Set(issues.map((issue) => issue.assignee).filter(Boolean))];
    return <article className="baseline-context-panel" aria-label="Original Jira baseline">
        <div className="baseline-context-heading">
            <div><span className="universe-step-tag">BASELINE</span><h2>Current Jira Project</h2><p>{project.name} <span>·</span> {project.key}</p></div>
            <small>{IS_LOCAL_PREVIEW ? 'Local preview · sample data' : 'Live Jira snapshot · read-only'}</small>
        </div>
        {issueState.loading ? (
            <div className="baseline-context-state" role="status"><span className="loading-indicator" /> Loading baseline issues…</div>
        ) : issueState.error ? (
            <div className="baseline-context-state baseline-context-error" role="alert"><span>{issueState.error}</span><button type="button" className="retry-button" onClick={onRetry}>Try again</button></div>
        ) : issues.length ? (
            <div className="baseline-context-metrics">
                <span><strong>{issues.length}</strong> Jira issues</span>
                <span><strong>{assignees.length}</strong> assignees represented</span>
                <span>Statuses: {Object.entries(issues.reduce((counts, issue) => {
                    const status = issue.status || 'Unknown';
                    counts[status] = (counts[status] || 0) + 1;
                    return counts;
                }, {})).map(([status, count]) => `${status} ${count}`).join(' · ')}</span>
            </div>
        ) : (
            <div className="baseline-context-state" role="status">No Jira issues were returned for this project.</div>
        )}
        <p className="baseline-context-note">Universe A and Universe B are each generated independently from this same baseline. Neither changes Jira.</p>
    </article>;
}

function ScenarioChangeEditor({ change, index, issues, onChange, onRemove, universe }) {
    const selectableIssues = issues.slice(0, 50);
    const fieldOptions = change.targetType === 'issue'
        ? ISSUE_CHANGE_FIELDS
        : [{ value: 'teamSize', label: 'Team size' }];
    const observedStatuses = issues.map((issue) => issue.status).filter(Boolean);
    const statusOptions = [...new Set([...STATUS_CHANGE_OPTIONS, ...observedStatuses])];
    const valueId = `universe-${universe.toLowerCase()}-change-${index}-value`;
    const valueLabel = fieldOptions.find((field) => field.value === change.field)?.label || 'Value';
    const setField = (field, value) => onChange({ ...change, [field]: value });

    return <article className="scenario-change-card">
        <div className="scenario-change-header"><strong>Change {index + 1}</strong><button type="button" className="scenario-remove-button" onClick={onRemove} aria-label={`Remove change ${index + 1} from Universe ${universe}`}>Remove</button></div>
        <div className="scenario-change-grid">
            <label>Apply to<select value={change.targetType} onChange={(event) => {
                const targetType = event.target.value;
                onChange({
                    targetType,
                    field: targetType === 'issue' ? 'summary' : 'teamSize',
                    value: '',
                    ...(targetType === 'issue' && issues.length ? { issueKey: issues[0].key } : {}),
                });
            }}><option value="issue">Jira issue</option><option value="project">Project</option></select></label>
            {change.targetType === 'issue' && <label>Jira issue<select value={change.issueKey || ''} onChange={(event) => setField('issueKey', event.target.value)}><option value="">Select an issue</option>{selectableIssues.map((issue) => <option key={issue.key} value={issue.key}>{issue.key} · {issue.summary || 'Untitled issue'}</option>)}</select></label>}
            <label>Field<select value={change.field} onChange={(event) => onChange({ ...change, field: event.target.value, value: '' })}>{fieldOptions.map((field) => <option key={field.value} value={field.value}>{field.label}</option>)}</select></label>
            <label htmlFor={valueId}>{valueLabel}
                {change.targetType === 'project' ? (
                    <input id={valueId} type="number" min="0" step="1" value={change.value} placeholder="e.g. 6" onChange={(event) => setField('value', event.target.value)} />
                ) : change.field === 'status' ? (
                    <select id={valueId} value={change.value} onChange={(event) => setField('value', event.target.value)}><option value="">Choose a status</option>{statusOptions.map((status) => <option key={status} value={status}>{status}</option>)}</select>
                ) : change.field === 'dueDate' ? (
                    <input id={valueId} type="date" value={change.value} onChange={(event) => setField('value', event.target.value)} />
                ) : (
                    <input id={valueId} type="text" maxLength={500} value={change.value} placeholder={change.field === 'assignee' ? 'Display name (blank to unassign)' : `Enter ${valueLabel.toLowerCase()}`} onChange={(event) => setField('value', event.target.value)} />
                )}
            </label>
        </div>
        {change.targetType === 'project' && <p className="scenario-field-note">Team size is recorded in the scenario data; it is not part of the backend’s issue comparison metrics.</p>}
        {change.targetType === 'issue' && !issues.length && <p className="scenario-field-note" role="status">No Jira issues are available to target. Retry the baseline load or use the project-level team size change.</p>}
        {change.targetType === 'issue' && issues.length > 50 && <p className="scenario-field-note">Select from the 50 most recently created Jira issues.</p>}
    </article>;
}

function UniverseScenarioPanel({ label, config, issues, onChange }) {
    const updateChange = (index, change) => {
        onChange((current) => ({ ...current, changes: current.changes.map((item, itemIndex) => itemIndex === index ? change : item) }));
    };
    const addChange = () => {
        onChange((current) => ({ ...current, changes: [...current.changes, { targetType: 'issue', field: 'summary', value: '', ...(issues.length ? { issueKey: issues[0].key } : {}) }] }));
    };
    const removeChange = (index) => {
        onChange((current) => ({ ...current, changes: current.changes.filter((_, itemIndex) => itemIndex !== index) }));
    };

    return <article className={`universe-config-card universe-config-${label.toLowerCase()} universe-scenario-panel`} aria-labelledby={`universe-${label.toLowerCase()}-title`}>
        <header className="universe-config-heading">
            <span className="universe-step-tag">ALTERNATIVE FUTURE</span>
            <h2 id={`universe-${label.toLowerCase()}-title`}>Universe <span>{label}</span></h2>
            <p>Independent scenario from the original Jira baseline</p>
        </header>
        <div className="universe-config-body">
            <label className="scenario-description-label">Scenario description <span>Optional context</span>
                <textarea maxLength={500} rows={2} value={config.description} placeholder="Describe this possible future…" onChange={(event) => {
                    const description = event.target.value;
                    onChange((current) => ({ ...current, description }));
                }} />
            </label>
            <div className="scenario-changes-heading"><h3>Hypothetical changes</h3><p>Only supported Jira issue fields and project team size can be changed.</p></div>
            {config.changes.map((change, index) => <ScenarioChangeEditor key={`${label}-${index}`} universe={label} change={change} index={index} issues={issues} onChange={(nextChange) => updateChange(index, nextChange)} onRemove={() => removeChange(index)} />)}
            <button type="button" className="scenario-add-button" onClick={addChange}>＋ Add a change</button>
        </div>
    </article>;
}

function UniversesScreen({ project, issueState, values, setValues, onRetry, onBack, onNext }) {
    const issues = issueState.issues || [];
    return <SimulationSetupFrame project={project} step={2}>
        <BaselineContextPanel project={project} issueState={issueState} onRetry={onRetry} />
        <div className="universes-comparison" aria-label="Configure two independent futures from the Jira baseline">
            <UniverseScenarioPanel label="A" config={values.A} issues={issues} onChange={(update) => setValues((current) => ({ ...current, A: typeof update === 'function' ? update(current.A) : update }))} />
            <div className="universes-vs" aria-hidden="true"><span>VS</span></div>
            <UniverseScenarioPanel label="B" config={values.B} issues={issues} onChange={(update) => setValues((current) => ({ ...current, B: typeof update === 'function' ? update(current.B) : update }))} />
        </div>
        <footer className="universe-step-actions"><button type="button" className="moment-back-button" onClick={onBack}>← Back to Butterfly Moment</button><button type="button" className="moment-continue-button" onClick={onNext}>Next: Review &amp; Run →</button></footer>
    </SimulationSetupFrame>;
}

function formatScenarioChange(change) {
    const target = change.targetType === 'issue' ? change.issueKey : 'Project';
    const value = change.field === 'teamSize'
        ? `${change.value} people`
        : change.field === 'assignee' && !change.value
            ? 'Unassigned'
            : String(change.value ?? '');
    return `${target} · ${change.field} → ${value || 'Not set'}`;
}

function ReviewRunScreen({ project, draft, runLoading, runError, onRun, onBack, onBackToMoment }) {
    const scenarios = ['A', 'B'];
    return <SimulationSetupFrame project={project} step={3}>
        <section className="simulation-review" aria-labelledby="review-title"><p className="universe-step-tag">STEP 03</p><h2 id="review-title">Review &amp; Run</h2><p className="review-intro">Review the Butterfly Moment and both universe configurations before running.</p>
            <article className="review-moment-card"><h3>Butterfly Moment</h3><p><strong>{draft.butterflyMoment.title}</strong></p><p>{draft.butterflyMoment.description}</p><p>{draft.butterflyMoment.importance}</p></article>
            <div className="review-project-context"><strong>Jira project</strong><span>{project.name} · {project.key}</span></div>
            <div className="review-universe-grid">{scenarios.map((label) => {
                const scenario = draft.universes[label];
                return <article className={`review-universe-card universe-config-${label.toLowerCase()}`} key={label}>
                    <span className="universe-step-tag">UNIVERSE {label} · USER-PROVIDED</span>
                    <h3>Independent alternative</h3>
                    <p className="review-scenario-description">{scenario.description.trim() || 'No scenario description provided.'}</p>
                    <ul>{scenario.changes.map((change, index) => <li key={`${change.targetType}-${change.issueKey || change.field}-${index}`}>{formatScenarioChange(change)}</li>)}</ul>
                </article>;
            })}</div>
            {runError && <p className="run-error-message" role="alert">{runError}<button type="button" onClick={onRun} disabled={runLoading}>Try again</button></p>}
        </section>
        <footer className="universe-step-actions"><button type="button" className="moment-back-button" onClick={onBack} disabled={runLoading}>← Back to Universes A &amp; B</button><button type="button" className="moment-back-button" onClick={onBackToMoment} disabled={runLoading}>Back to Butterfly Moment</button><button type="button" className="moment-continue-button" onClick={onRun} disabled={runLoading}>{runLoading ? 'Running…' : 'Run Simulation'}</button></footer>
    </SimulationSetupFrame>;
}

const COMPARISON_METRICS = [
    { key: 'totalIssues', label: 'Total issues' },
    { key: 'completedIssues', label: 'Completed issues' },
    { key: 'inProgressIssues', label: 'In progress' },
    { key: 'notStartedIssues', label: 'Not started' },
    { key: 'unknownStatusIssues', label: 'Unknown status' },
    { key: 'unassignedIssues', label: 'Unassigned issues' },
    { key: 'completionRate', label: 'Completion rate' },
];

function formatMetricValue(value, metric) {
    if (value === null || value === undefined || !Number.isFinite(value)) return 'Unavailable';
    return metric === 'completionRate' ? `${value}%` : String(value);
}

function formatDifferenceValue(value, metric) {
    if (value === null || value === undefined || !Number.isFinite(value)) return 'Unavailable';
    const formatted = metric === 'completionRate' ? `${Math.abs(value)}%` : String(Math.abs(value));
    return value > 0 ? `+${formatted}` : value < 0 ? `−${formatted}` : formatted;
}

function actualChangeValue(change, universe) {
    const data = universe?.data;
    if (!data) return undefined;
    if (change.targetType === 'project') return data.projectVariables?.[change.field];
    const issue = Array.isArray(data.issues)
        ? data.issues.find((item) => item.key === change.issueKey)
        : null;
    return issue ? issue[change.field] : undefined;
}

function displayActualValue(value) {
    if (value === undefined) return 'Unavailable';
    if (value === null || value === '') return 'Unassigned';
    return typeof value === 'object' ? JSON.stringify(value) : String(value);
}

function formatAnalysisCount(value) {
    return Number.isFinite(value) ? String(value) : 'Not provided';
}

function AnalysisDistributionTable({ title, rows }) {
    const entries = rows && typeof rows === 'object' && !Array.isArray(rows)
        ? Object.entries(rows)
        : [];

    return <article className="analysis-data-card">
        <h3>{title}</h3>
        {entries.length ? <div className="analysis-table-wrap">
            <table className="analysis-comparison-table">
                <thead><tr><th scope="col">Category</th><th scope="col">Baseline</th><th scope="col">Universe A</th><th scope="col">Universe B</th></tr></thead>
                <tbody>{entries.map(([category, values]) => <tr key={category}>
                    <th scope="row">{category}</th>
                    <td>{formatAnalysisCount(values?.baseline)}</td>
                    <td>{formatAnalysisCount(values?.universeA)}</td>
                    <td>{formatAnalysisCount(values?.universeB)}</td>
                </tr>)}</tbody>
            </table>
        </div> : <p className="analysis-unavailable">No {title.toLowerCase()} data was returned.</p>}
    </article>;
}

function RiskAnalysisSection({ comparison }) {
    const unassignedByState = [
        ['Baseline', comparison?.baseline?.unassignedIssues],
        ['Universe A', comparison?.universeA?.unassignedIssues],
        ['Universe B', comparison?.universeB?.unassignedIssues],
    ];

    return <section className="results-analysis-section" aria-labelledby="risk-analysis-title">
        <header className="results-analysis-heading">
            <p className="eyebrow">BACKEND COMPARISON DATA</p>
            <h2 id="risk-analysis-title">Risk Analysis</h2>
            <p>Available indicators are shown as returned; no risk levels are inferred.</p>
        </header>
        <div className="analysis-summary-grid">
            <article className="analysis-data-card">
                <h3>Unassigned tasks</h3>
                <div className="analysis-state-values">{unassignedByState.map(([label, value]) => <div key={label}>
                    <span>{label}</span><strong>{formatAnalysisCount(value)}</strong>
                </div>)}</div>
            </article>
            <article className="analysis-data-card">
                <h3>Deadline risks</h3>
                <p className="analysis-unavailable">Deadline dates may exist in issue data, but the backend does not return deadline-risk results.</p>
            </article>
        </div>
        <div className="analysis-data-grid">
            <AnalysisDistributionTable title="Priority distribution" rows={comparison?.priorityComparison} />
            <AnalysisDistributionTable title="Workload distribution" rows={comparison?.workloadComparison} />
        </div>
    </section>;
}

function DependenciesAnalysisSection() {
    return <section className="results-analysis-section" aria-labelledby="dependencies-analysis-title">
        <header className="results-analysis-heading">
            <p className="eyebrow">BACKEND ANALYSIS DATA</p>
            <h2 id="dependencies-analysis-title">Dependencies Analysis</h2>
            <p>Dependency details are not part of the current simulation response.</p>
        </header>
        <div className="analysis-data-grid">
            {[
                ['Task dependencies', 'Dependency links are not returned.'],
                ['Blocked tasks', 'Blocked-task analysis is not returned.'],
                ['Unresolved dependencies', 'Unresolved-dependency analysis is not returned.'],
            ].map(([title, message]) => <article className="analysis-data-card" key={title}>
                <h3>{title}</h3>
                <p className="analysis-unavailable">{message}</p>
            </article>)}
        </div>
    </section>;
}

function UniverseResultDetails({ label, universe, changes, appliedChanges }) {
    return <article className={`review-universe-card universe-config-${label.toLowerCase()} result-scenario-card`}>
        <span className="universe-step-tag">UNIVERSE {label} · SIMULATED</span>
        <h3>{universe?.scenario?.title || `Universe ${label}`}</h3>
        <p className="review-scenario-description">{universe?.scenario?.description || 'No scenario description provided.'}</p>
        <p className="result-applied-count">Backend-applied changes: {Number.isFinite(appliedChanges) ? appliedChanges : 'Unavailable'}</p>
        <ul>{changes.map((change, index) => <li key={`${change.targetType}-${change.issueKey || change.field}-${index}`}>
            <span>{formatScenarioChange(change)}</span>
            <small>Simulated value: {displayActualValue(actualChangeValue(change, universe))}</small>
        </li>)}</ul>
    </article>;
}

function SimulationResultsScreen({ project, result, draft, onBack, onNewSimulation }) {
    const comparison = result?.comparison || {};
    const baseline = comparison.baseline || {};
    const universeA = comparison.universeA || {};
    const universeB = comparison.universeB || {};
    const differences = comparison.differences || {};
    const projectKey = result?.projectKey || result?.baseline?.projectKey || project.key;

    return <section className="simulation-results-page" aria-labelledby="results-title">
        <header className="results-heading"><p className="eyebrow">SIMULATION COMPLETE · {projectKey}</p><h1 id="results-title">Three project states. One comparison.</h1><p>Universe A and Universe B were simulated independently from the original Jira baseline.</p></header>
        <section className="results-metrics-panel" aria-label="Baseline and universe comparison">
            <div className="results-state-labels"><span>Baseline</span><span>Universe A</span><span>Δ A vs baseline</span><span>Universe B</span><span>Δ B vs baseline</span></div>
            <div className="results-table-wrap"><table className="results-metrics-table">
                <thead><tr><th scope="col">Metric</th><th scope="col">Baseline</th><th scope="col">Universe A</th><th scope="col">Difference</th><th scope="col">Universe B</th><th scope="col">Difference</th></tr></thead>
                <tbody>{COMPARISON_METRICS.map((metric) => {
                    const difference = differences[metric.key] || {};
                    return <tr key={metric.key}>
                        <th scope="row">{metric.label}</th>
                        <td>{formatMetricValue(baseline[metric.key], metric.key)}</td>
                        <td>{formatMetricValue(universeA[metric.key], metric.key)}</td>
                        <td>{formatDifferenceValue(difference.differenceA, metric.key)}</td>
                        <td>{formatMetricValue(universeB[metric.key], metric.key)}</td>
                        <td>{formatDifferenceValue(difference.differenceB, metric.key)}</td>
                    </tr>;
                })}</tbody>
            </table></div>
            <p className="results-source-note">Metrics and differences are calculated by the simulation backend from the Jira baseline and each independent scenario.</p>
        </section>
        <RiskAnalysisSection comparison={comparison} />
        <DependenciesAnalysisSection />
        <section className="results-scenarios" aria-label="Simulated scenario details">
            <UniverseResultDetails label="A" universe={result.universeA} changes={draft.universes.A.changes} appliedChanges={result.simulationSummary?.universeAChanges} />
            <UniverseResultDetails label="B" universe={result.universeB} changes={draft.universes.B.changes} appliedChanges={result.simulationSummary?.universeBChanges} />
        </section>
        <ProjectProjectionPanel projectKey={project.key} />
        <footer className="universe-step-actions"><button type="button" className="moment-back-button" onClick={onBack}>← Back to Review &amp; Run</button><button type="button" className="moment-continue-button" onClick={onNewSimulation}>New Simulation →</button></footer>
    </section>;
}

function ProjectProjectionPanel({ projectKey }) {
    const [projectionState, setProjectionState] = useState({ loading: false, error: '', result: null, requiresManualThroughput: false, historicalCompletions: null });
    const [completedIssues, setCompletedIssues] = useState('');
    const [periodWeeks, setPeriodWeeks] = useState('4');
    const [manualError, setManualError] = useState('');
    const requestLock = useRef(false);
    const lastManualThroughput = useRef(null);

    async function requestProjection(manualThroughput) {
        if (requestLock.current) return;
        if (!IS_FORGE_CONTEXT) {
            setProjectionState((current) => ({ ...current, error: 'Project projections can only be requested inside the Jira Forge app.' }));
            return;
        }

        requestLock.current = true;
        lastManualThroughput.current = manualThroughput || null;
        setProjectionState((current) => ({
            ...current,
            loading: true,
            error: '',
            result: null,
            requiresManualThroughput: Boolean(manualThroughput),
        }));
        setManualError('');
        try {
            const { invoke } = await import('@forge/bridge');
            const payload = {
                projectKey,
                ...(manualThroughput ? { manualThroughput } : {}),
            };
            const response = await invoke('getProjectProjection', payload);
            if (response?.requiresManualThroughput === true) {
                setProjectionState({
                    loading: false,
                    error: '',
                    result: null,
                    requiresManualThroughput: true,
                    historicalCompletions: response.historicalCompletions,
                });
                return;
            }
            if (
                response?.success !== true ||
                !response.projection?.projection ||
                typeof response.projection.projection !== 'object'
            ) {
                setProjectionState({
                    loading: false,
                    error: response?.message || 'The projection service returned an invalid response.',
                    result: null,
                    requiresManualThroughput: false,
                    historicalCompletions: null,
                });
                return;
            }
            setProjectionState({
                loading: false,
                error: '',
                result: response,
                requiresManualThroughput: false,
                historicalCompletions: null,
            });
        } catch (error) {
            setProjectionState({
                loading: false,
                error: error?.message || 'Unable to request a project projection.',
                result: null,
                requiresManualThroughput: Boolean(manualThroughput),
                historicalCompletions: manualThroughput ? projectionState.historicalCompletions : null,
            });
        } finally {
            requestLock.current = false;
        }
    }

    function submitManualThroughput(event) {
        event.preventDefault();
        if (!completedIssues.trim()) {
            setManualError('Enter the number of completed issues.');
            return;
        }
        if (!periodWeeks.trim()) {
            setManualError('Enter the period in weeks.');
            return;
        }
        const completed = Number(completedIssues);
        const weeks = Number(periodWeeks);
        if (!Number.isInteger(completed) || completed < 0) {
            setManualError('Enter a non-negative whole number of completed issues.');
            return;
        }
        if (!Number.isFinite(weeks) || weeks <= 0) {
            setManualError('Enter a period greater than zero weeks.');
            return;
        }
        requestProjection({ completedIssues: completed, periodWeeks: weeks });
    }

    const projection = projectionState.result?.projection?.projection;
    const historicalData = projectionState.result?.historicalData;
    const assumptions = Array.isArray(projectionState.result?.projection?.assumptions)
        ? projectionState.result.projection.assumptions
        : [];
    const projectionFields = projection ? [
        ['Project key', projection.projectKey],
        ['Estimated completion (weeks)', projection.estimatedWeeks],
        ['Weekly throughput (issues/week)', projection.throughput?.weeklyThroughput],
        ['Throughput source', projection.throughput?.source === 'jira_history'
            ? 'Jira history'
            : projection.throughput?.source === 'manual'
                ? 'Manual throughput'
                : projection.throughput?.source],
        ['Remaining issues', projection.remainingTasks],
        ['Total issues', projection.totalTasks],
        ['Completed issues', projection.completedTasks],
        ['Unknown-status issues', projection.unknownStatusIssues],
        ['Projection status', projection.status],
        ['Throughput window (weeks)', projection.throughput?.historicalWindowWeeks],
    ] : [];
    const displayProjectionValue = (value) => (
        value === null || value === undefined || value === ''
            ? 'Unavailable'
            : String(value)
    );

    return <section className="projection-panel" aria-labelledby="projection-title">
        <div className="projection-panel-heading"><div><p className="eyebrow">SEPARATE PROJECT FORECAST</p><h2 id="projection-title">Project Projection</h2><p>Uses Jira history or user-provided throughput; this does not change the simulation results.</p></div>
            {!projectionState.requiresManualThroughput && <button type="button" className="secondary-button" onClick={() => requestProjection()} disabled={projectionState.loading}>{projectionState.loading ? 'Generating…' : projection ? 'Regenerate projection' : 'Generate projection'}</button>}
        </div>
        {projectionState.loading && <div className="baseline-context-state" role="status"><span className="loading-indicator" /> Generating project projection…</div>}
        {projectionState.error && <div className="projection-error" role="alert"><span>{projectionState.error}</span><button type="button" className="retry-button" onClick={() => requestProjection(lastManualThroughput.current)} disabled={projectionState.loading}>Try again</button></div>}
        {projectionState.requiresManualThroughput && <form className="manual-throughput-form" onSubmit={submitManualThroughput}>
            <p>Historical data is insufficient ({Number.isFinite(projectionState.historicalCompletions) ? projectionState.historicalCompletions : 'unavailable'} completed issues in the backend’s 4-week window). Provide the actual completed issue count and period to continue.</p>
            <label>Issues completed<input type="number" min="0" step="1" value={completedIssues} onChange={(event) => setCompletedIssues(event.target.value)} required /></label>
            <label>Period in weeks<input type="number" min="0" step="any" value={periodWeeks} onChange={(event) => setPeriodWeeks(event.target.value)} required /></label>
            <button type="submit" className="secondary-button" disabled={projectionState.loading}>Generate with manual throughput</button>
            {manualError && <p className="run-error-message" role="alert">{manualError}</p>}
        </form>}
        {!projection && !projectionState.loading && !projectionState.error && !projectionState.requiresManualThroughput && <p className="projection-empty-state" role="status">Generate a projection to view an estimate based on available Jira history or manual throughput.</p>}
        {projection && <>
            <div className="projection-result">{projectionFields.map(([label, value]) => <div key={label}><span>{label}</span><strong>{displayProjectionValue(value)}</strong></div>)}</div>
            {historicalData && <details className="projection-history-details">
                <summary>Historical throughput data</summary>
                <div className="projection-history-grid">
                    <div><span>Completed issues in history</span><strong>{displayProjectionValue(historicalData.completedIssues)}</strong></div>
                    <div><span>Window (weeks)</span><strong>{displayProjectionValue(historicalData.windowWeeks)}</strong></div>
                    <div><span>Window (days)</span><strong>{displayProjectionValue(historicalData.windowDays)}</strong></div>
                    <div><span>Window start</span><strong>{displayProjectionValue(historicalData.windowStart)}</strong></div>
                    <div><span>Window end</span><strong>{displayProjectionValue(historicalData.windowEnd)}</strong></div>
                </div>
            </details>}
            <div className="projection-assumptions">
                <h3>Projection assumptions</h3>
                {assumptions.length
                    ? <ul>{assumptions.map((assumption, index) => <li key={`${assumption}-${index}`}>{assumption}</li>)}</ul>
                    : <p>No assumptions were returned.</p>}
            </div>
        </>}
    </section>;
}

function App() {
    const [language, setLanguage] = useState(() => ['en', 'fr', 'ar'].includes(readPreference('parallel.language', 'en')) ? readPreference('parallel.language', 'en') : 'en');
    const [theme, setTheme] = useState(() => readPreference('parallel.theme', 'dark') === 'light' ? 'light' : 'dark');
    const [defaultFocus, setDefaultFocus] = useState(() => readPreference('parallel.defaultFocus', 'balanced'));
    const [jiraAlerts, setJiraAlerts] = useState(() => readPreference('parallel.jiraAlerts', 'true') !== 'false');
    const [accountContext, setAccountContext] = useState(null);
    const [notificationOpen, setNotificationOpen] = useState(false);
    const [supportNotice, setSupportNotice] = useState('');
    const t = (key) => UI_COPY[language]?.[key] || UI_COPY.en[key] || key;
    const [projects, setProjects] = useState(IS_FORGE_CONTEXT ? [] : PREVIEW_PROJECTS);
    const [selectedProject, setSelectedProject] = useState(null);
    const [search, setSearch] = useState('');
    const [activeNav, setActiveNav] = useState('Dashboard');
    const [isChoosingProject, setIsChoosingProject] = useState(false);
    const [projectsLoading, setProjectsLoading] = useState(IS_FORGE_CONTEXT);
    const [projectsError, setProjectsError] = useState('');
    const [projectReloadKey, setProjectReloadKey] = useState(0);
    const [issueState, setIssueState] = useState({ projectKey: null, loading: false, error: '', issues: [] });
    const [issueReloadKey, setIssueReloadKey] = useState(0);
    // This page reads only in-memory results. No records are present in the
    // current frontend flow, so the initial history is intentionally empty.
    const [simulationResults, setSimulationResults] = useState([]);
    const [selectedSimulation, setSelectedSimulation] = useState(null);
    const [isStartingSimulation, setIsStartingSimulation] = useState(false);
    const [simulationStep, setSimulationStep] = useState(1);
    const [simulationDraft, setSimulationDraft] = useState(createSimulationDraft);
    const [simulationResult, setSimulationResult] = useState(null);
    const [simulationRunLoading, setSimulationRunLoading] = useState(false);
    const [simulationRunError, setSimulationRunError] = useState('');
    const simulationRunLock = useRef(false);
    const momentValues = simulationDraft.butterflyMoment;
    const universeValues = simulationDraft.universes;
    const setMomentValues = (update) => setSimulationDraft((current) => ({
        ...current,
        butterflyMoment: typeof update === 'function' ? update(current.butterflyMoment) : update,
    }));
    const setUniverseValues = (update) => setSimulationDraft((current) => ({
        ...current,
        universes: typeof update === 'function' ? update(current.universes) : update,
    }));
    const [simulationQuery, setSimulationQuery] = useState('');
    const [simulationFilter, setSimulationFilter] = useState('All');
    const selectedProjectKey = selectedProject ? selectedProject.key : null;

    async function runSimulation() {
        if (simulationRunLock.current) return;
        const request = createSimulationPayload(selectedProject, simulationDraft, currentIssueState.issues || []);
        if (request.error) {
            setSimulationRunError(request.error);
            return;
        }
        if (!IS_FORGE_CONTEXT) {
            setSimulationRunError('Run Simulation is available only inside the Jira Forge app. Local preview data is not sent to the backend.');
            return;
        }

        simulationRunLock.current = true;
        setSimulationRunLoading(true);
        setSimulationRunError('');
        try {
            const { invoke } = await import('@forge/bridge');
            const response = await invoke('runProjectSimulation', request.payload);
            if (response?.success !== true) {
                setSimulationRunError(response?.message || 'The simulation service could not complete this request.');
                return;
            }
            if (
                !response.baseline ||
                !Array.isArray(response.baseline.issues) ||
                !response.universeA?.data ||
                !Array.isArray(response.universeA.data.issues) ||
                !response.universeB?.data ||
                !Array.isArray(response.universeB.data.issues) ||
                !response.comparison ||
                typeof response.comparison !== 'object'
            ) {
                setSimulationRunError('The simulation service returned an incomplete result. No results were displayed.');
                return;
            }

            setSimulationResult(response);
            setSimulationResults((current) => [...current, {
                ...response,
                id: `${response.projectKey}-${Date.now()}`,
                title: response.butterflyMoment?.title || 'Simulation',
                createdAt: new Date().toISOString(),
                projectName: selectedProject.name,
                projectKey: selectedProject.key,
                momentTitle: response.butterflyMoment?.title,
                butterflyMoment: response.butterflyMoment?.description,
            }]);
            setSimulationStep(4);
        } catch (error) {
            setSimulationRunError(error?.message || 'Unable to run the simulation. Check the Jira connection and try again.');
        } finally {
            simulationRunLock.current = false;
            setSimulationRunLoading(false);
        }
    }

    useEffect(() => {
        try {
            window.localStorage.setItem('parallel.language', language);
            window.localStorage.setItem('parallel.theme', theme);
            window.localStorage.setItem('parallel.defaultFocus', defaultFocus);
            window.localStorage.setItem('parallel.jiraAlerts', String(jiraAlerts));
        } catch { /* Preferences remain usable for this session if storage is blocked. */ }
        document.documentElement.lang = language;
        document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';
    }, [language, theme, defaultFocus, jiraAlerts]);

    useEffect(() => {
        // Import Forge APIs only inside a confirmed Forge iframe. A local Vite
        // preview never evaluates the bridge module.
        if (!IS_FORGE_CONTEXT) return undefined;
        let current = true;
        import('@forge/bridge').then(({ view }) => view.getContext()).then((context) => {
            if (current) setAccountContext(context);
        }).catch(() => {});
        return () => { current = false; };
    }, []);

    useEffect(() => {
        // Keep local preview self-contained; invoke is only called in Jira.
        if (!IS_FORGE_CONTEXT) {
            setProjects(PREVIEW_PROJECTS);
            setProjectsLoading(false);
            setProjectsError('');
            return undefined;
        }

        let current = true;
        setProjectsLoading(true);
        setProjectsError('');

        import('@forge/bridge')
            .then(({ invoke }) => invoke('getJiraProjects'))
            .then((result) => {
                if (!current) return;
                if (!result?.success || !Array.isArray(result.projects)) {
                    setProjects([]);
                    setProjectsError(result?.message || 'Unable to load Jira projects.');
                    return;
                }
                setProjects(result.projects);
            })
            .catch(() => {
                if (!current) return;
                setProjects([]);
                setProjectsError('Unable to load Jira projects. Please try again.');
            })
            .finally(() => {
                if (current) setProjectsLoading(false);
            });

        return () => { current = false; };
    }, [projectReloadKey]);

    useEffect(() => {
        if (!selectedProjectKey) {
            setIssueState({ projectKey: null, loading: false, error: '', issues: [] });
            return undefined;
        }

        // Show clearly labeled example issues in local preview without calling
        // the Forge bridge. Jira continues to use the resolver below.
        if (!IS_FORGE_CONTEXT) {
            setIssueState({
                projectKey: selectedProjectKey,
                loading: false,
                error: '',
                issues: PREVIEW_ISSUES.map((issue) => ({
                    ...issue,
                    key: issue.key.replace('ORBIT', selectedProjectKey),
                })),
            });
            return undefined;
        }

        let current = true;
        const projectKey = selectedProjectKey;
        setIssueState({ projectKey, loading: true, error: '', issues: [] });

        import('@forge/bridge')
            .then(({ invoke }) => invoke('getJiraIssues', { projectKey }))
            .then((result) => {
                if (!current) return;
                if (!result?.success || !Array.isArray(result.issues)) {
                    setIssueState({
                        projectKey,
                        loading: false,
                        error: result?.message || `Unable to load issues for ${projectKey}.`,
                        issues: [],
                    });
                    return;
                }
                setIssueState({ projectKey, loading: false, error: '', issues: result.issues });
            })
            .catch(() => {
                if (!current) return;
                setIssueState({ projectKey, loading: false, error: `Unable to load issues for ${projectKey}. Please try again.`, issues: [] });
            });

        return () => { current = false; };
    }, [selectedProjectKey, issueReloadKey]);

    const filteredProjects = projects.filter((project) => {
        const query = search.trim().toLowerCase();
        return (
            (project.name || '').toLowerCase().includes(query) ||
            (project.key || '').toLowerCase().includes(query)
        );
    });
    const currentIssueState = selectedProjectKey && issueState.projectKey === selectedProjectKey
        ? issueState
        : { projectKey: selectedProjectKey, loading: Boolean(selectedProjectKey), error: '', issues: [] };

    const dashboardStats = [
        { icon: 'projects', value: projectsLoading ? '…' : String(projects.length), title: 'Total Projects', detail: IS_LOCAL_PREVIEW ? 'Sample Jira projects' : 'Connected Jira projects' },
        { icon: 'simulations', value: IS_LOCAL_PREVIEW ? '3' : '—', title: 'Simulations', detail: IS_LOCAL_PREVIEW ? 'Sample preview data' : 'Simulation data unavailable' },
        { icon: 'track', value: IS_LOCAL_PREVIEW ? '2 / 3' : '—', title: 'On Track', detail: IS_LOCAL_PREVIEW ? 'Sample preview data' : 'Simulation data unavailable' },
        { icon: 'time', value: IS_LOCAL_PREVIEW ? '3h' : '—', title: 'Avg. Analysis Time', detail: IS_LOCAL_PREVIEW ? 'Sample preview data' : 'Simulation data unavailable' },
    ];

    function openProject(project) {
        setSelectedProject(project);
        if (isStartingSimulation) setSimulationDraft((current) => ({ ...current, projectKey: project.key }));
        setActiveNav(isStartingSimulation ? 'Simulations' : 'Projects');
        setIsChoosingProject(false);
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    function showOverview() {
        setSelectedProject(null);
        setIsChoosingProject(false);
        setIsStartingSimulation(false);
        setSimulationStep(1);
        setActiveNav('Dashboard');
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    function showProjects(startSimulation = false) {
        const startingSimulation = startSimulation === true;
        setSelectedProject(null);
        setIsChoosingProject(true);
        setIsStartingSimulation(startingSimulation);
        if (startingSimulation) {
            setSimulationStep(1);
            setSimulationDraft(createSimulationDraft());
            setSimulationResult(null);
            setSimulationRunError('');
        }
        setActiveNav(startingSimulation ? 'Simulations' : 'Projects');
    }

    function backToProjectSelection() {
        setSelectedProject(null);
        setIsChoosingProject(true);
        setIsStartingSimulation(true);
        setActiveNav('Simulations');
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    function showSimulations() {
        setSelectedProject(null);
        setIsChoosingProject(false);
        setIsStartingSimulation(false);
        setSelectedSimulation(null);
        setActiveNav('Simulations');
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    function showUtilityPage(page) {
        setSelectedProject(null);
        setIsChoosingProject(false);
        setIsStartingSimulation(false);
        setActiveNav(page);
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    const projectPanel = (
        <section className={`content-panel projects-panel${isChoosingProject ? ' full-width' : ''}`} id="projects" aria-labelledby="projects-title">
            <div className="panel-heading">
                <div className="panel-title-wrap"><span className="section-star" aria-hidden="true">✦</span><div><h2 id="projects-title">{t('projectsTitle')}</h2><p>{IS_LOCAL_PREVIEW ? t('projectsSample') : t('projectsLive')}</p></div></div>
                {!isChoosingProject && <button type="button" className="text-link" onClick={showProjects}>View all <span aria-hidden="true">→</span></button>}
            </div>
            {projectsLoading ? (
                <div className="jira-state" role="status"><span className="loading-indicator" /> Loading Jira projects…</div>
            ) : projectsError ? (
                <div className="jira-state jira-error" role="alert"><span>{projectsError}</span><button type="button" className="retry-button" onClick={() => setProjectReloadKey((key) => key + 1)}>Try again</button></div>
            ) : filteredProjects.length ? (
                <div className="projects-grid">
                    {filteredProjects.map((project, index) => (
                        <article className="project-card" key={project.id} role="button" tabIndex="0" aria-label={`Open ${project.name} project workspace`} onClick={() => openProject(project)} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); openProject(project); } }}>
                            <div className="project-card-top"><div className={`project-icon project-icon-${index % 4}`} aria-hidden="true">{(project.key || project.name || 'J').slice(0, 1)}</div><span className="project-key">{project.key}</span></div>
                            <h3>{project.name}</h3>
                            <p className="project-description">Key: {project.key}</p>
                            <div className="project-card-bottom"><span className="project-status"><i />{IS_LOCAL_PREVIEW ? 'Sample project' : (project.projectTypeKey || 'Jira project')}</span><button type="button" className="open-button" onClick={(event) => { event.stopPropagation(); openProject(project); }} aria-label={`Open ${project.name} project`}>›</button></div>
                        </article>
                    ))}
                </div>
            ) : (
                <div className="no-results"><span aria-hidden="true">⌕</span><h3>{projects.length ? 'No projects found' : 'No Jira projects available'}</h3><p>{projects.length ? 'Try another project name or Jira key.' : 'No projects were returned for this Jira account.'}</p></div>
            )}
        </section>
    );

    // Preview examples are intentionally confined to local Vite and marked as
    // samples. Forge shows only results supplied by the current in-memory flow.
    const sampleSimulationRecords = IS_LOCAL_PREVIEW ? PREVIEW_SIMULATIONS.map((item, index) => ({
        ...item,
        sample: true,
        projectKey: index === 1 ? 'ATLAS' : 'ORBIT',
        projectName: index === 1 ? 'Atlas platform' : 'Orbit product launch',
        createdAt: 'Sample date · local preview',
        momentTitle: item.title,
        butterflyMoment: `Sample decision: ${item.title.toLowerCase()}`,
        universeA: { summary: 'Sample path: keep the current plan and move in smaller steps.', changes: ['Lower short-term disruption', 'Gradual delivery timeline'] },
        universeB: { summary: 'Sample path: invest in the alternative and accelerate the change.', changes: ['Higher initial effort', 'Earlier potential impact'] },
    })) : [];
    const availableSimulations = [...(IS_LOCAL_PREVIEW ? sampleSimulationRecords : simulationResults)];
    return (
        <div className={`app theme-${theme}`} dir={language === 'ar' ? 'rtl' : 'ltr'}>
            <aside className="sidebar">
                <a className="logo" href="#overview" onClick={(event) => { event.preventDefault(); showOverview(); }} aria-label="PARALLEL Dashboard">
                    <img src={PARALLEL_LOGO} alt="" /><span>PARALLEL</span>
                </a>
                <nav className="workspace-nav" aria-label="Main navigation">
                    <p className="menu-label">{t('workspace')}</p>
                    {['Dashboard', 'Projects', 'Simulations'].map((item) => (
                        <button key={item} type="button" className={activeNav === item ? 'active' : ''} onClick={item === 'Dashboard' ? showOverview : item === 'Projects' ? showProjects : showSimulations}>
                            <NavIcon name={item} /><span>{item === 'Dashboard' ? t('dashboard') : item === 'Projects' ? t('projects') : t('simulations')}</span>
                        </button>
                    ))}
                    <div className="nav-divider" />
                    {['Settings', 'Help & Support'].map((item) => (
                        <button key={item} type="button" className={activeNav === item ? 'active' : ''} onClick={() => showUtilityPage(item)}><NavIcon name={item} /><span>{item === 'Settings' ? t('settings') : t('help')}</span></button>
                    ))}
                </nav>
                <div className="sidebar-footer"><span className="sidebar-glow" aria-hidden="true" /><p>One project.<br />Two possible futures.</p><span className="sidebar-rule" /></div>
            </aside>

            <main className={'main-content' + (selectedProject && isStartingSimulation ? ' universe-configuration-screen' : '')} id="overview">
                <header className="topbar">
                    <label className="global-search"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 5 5" /></svg><span className="sr-only">{t('search')}</span><input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder={t('search')} /></label>
                    <div className="topbar-actions"><div className="notification-wrap"><button type="button" className="notification-button" aria-label={t('notifications')} aria-expanded={notificationOpen} onClick={() => setNotificationOpen((open) => !open)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" /></svg>{jiraAlerts && projectsError && <i />}</button>{notificationOpen && <div className="notification-popover" role="status">{jiraAlerts && projectsError ? `${t('jiraConnectionError')}: ${projectsError}` : t('noNotifications')}</div>}</div><button type="button" className="profile-button" aria-label={t('profile')}><span className="profile-avatar">P</span><span className="profile-label">{t('profile')}</span><span className="profile-chevron">⌄</span></button></div>
                </header>

                {!IS_FORGE_CONTEXT && <div className="preview-notice" role="status"><span className="preview-indicator" aria-hidden="true" />{activeNav === 'Simulations' ? 'Local preview · simulation examples are sample data, not saved results' : 'Local preview · sample projects and simulations'}</div>}

                {selectedProject && isStartingSimulation ? (
                    simulationStep === 1 ? <ButterflyMomentScreen project={selectedProject} values={momentValues} setValues={setMomentValues} onBack={backToProjectSelection} onNext={() => setSimulationStep(2)} />
                        : simulationStep === 2 ? <UniversesScreen project={selectedProject} issueState={currentIssueState} values={universeValues} setValues={setUniverseValues} onRetry={() => setIssueReloadKey((key) => key + 1)} onBack={() => setSimulationStep(1)} onNext={() => { setSimulationRunError(''); setSimulationStep(3); }} />
                            : simulationStep === 3 ? <ReviewRunScreen project={selectedProject} draft={simulationDraft} runLoading={simulationRunLoading} runError={simulationRunError} onRun={runSimulation} onBack={() => { setSimulationRunError(''); setSimulationStep(2); }} onBackToMoment={() => { setSimulationRunError(''); setSimulationStep(1); }} />
                                : simulationResult ? <SimulationResultsScreen project={selectedProject} result={simulationResult} draft={simulationDraft} onBack={() => setSimulationStep(3)} onNewSimulation={() => showProjects(true)} />
                                    : <section className="simulation-review" role="alert"><p>No successful simulation result is available.</p><button type="button" className="moment-back-button" onClick={() => setSimulationStep(3)}>Return to Review &amp; Run</button></section>
                ) : selectedProject ? (
                    <section className="project-workspace" aria-labelledby="workspace-title">
                        <button type="button" className="back-button" onClick={showProjects}>← <span>Back to Projects</span></button>
                        <div className="workspace-heading"><div className="project-monogram" aria-hidden="true">{selectedProject.key.slice(0, 1)}</div><div><p className="eyebrow">PROJECT WORKSPACE · {selectedProject.key}</p><h1 id="workspace-title">{selectedProject.name}</h1><p className="workspace-description">Jira project {selectedProject.key}</p></div></div>
                        <div className="project-details"><article className="detail-card"><span>Jira project key</span><strong>{selectedProject.key}</strong></article><article className="detail-card"><span>Issues returned</span><strong>{currentIssueState.loading ? 'Loading…' : currentIssueState.error ? '—' : currentIssueState.issues.length}</strong></article></div>
                        <section className="recent-section" id="project-simulations" aria-labelledby="issues-title"><div className="section-heading"><div><p className="eyebrow">PROJECT WORKSPACE</p><h2 id="issues-title">Jira Issues</h2><p>Showing the {Math.min(currentIssueState.issues.length, 50)} most recent issues for {selectedProject.key}.</p></div></div>
                            {currentIssueState.loading ? <div className="jira-state" role="status"><span className="loading-indicator" /> Loading issues for {selectedProject.key}…</div>
                                : currentIssueState.error ? <div className="jira-state jira-error" role="alert"><span>{currentIssueState.error}</span><button type="button" className="retry-button" onClick={() => setIssueReloadKey((key) => key + 1)}>Try again</button></div>
                                    : currentIssueState.issues.length === 0 ? <div className="jira-state" role="status">No Jira issues were returned for this project.</div>
                                        : <div className="jira-issue-list" aria-label={`Jira issues for ${selectedProject.key}`}>{currentIssueState.issues.slice(0, 50).map((issue) => <article className="jira-issue" key={issue.id || issue.key}><div className="jira-issue-main"><div className="jira-issue-meta"><strong>{issue.key}</strong><span>{issue.issueType || 'Issue'}</span></div><h3>{issue.summary || 'Untitled issue'}</h3><p>{issue.assignee ? `Assigned to ${issue.assignee}` : 'Unassigned'}{issue.priority ? ` · ${issue.priority} priority` : ''}</p></div><span className="jira-issue-status">{issue.status || 'No status'}</span></article>)}</div>}
                        </section>
                    </section>
                ) : activeNav === 'Simulations' && !isChoosingProject ? (
                    <SimulationManager records={availableSimulations} selectedSimulation={selectedSimulation} setSelectedSimulation={setSelectedSimulation} query={simulationQuery} setQuery={setSimulationQuery} filter={simulationFilter} setFilter={setSimulationFilter} onAdd={() => showProjects(true)} />
                ) : activeNav === 'Settings' || activeNav === 'Help & Support' ? (
                    activeNav === 'Settings' ? <section className="utility-page settings-page" aria-labelledby="settings-title">
                        <div className="utility-heading"><p className="eyebrow">PARALLEL · WORKSPACE</p><h1 id="settings-title">{t('settingsTitle')}</h1><p>{t('settingsIntro')}</p></div>
                        <div className="utility-grid">
                            <article className="utility-card"><h2>{t('language')}</h2><p>Choose the language used across the workspace.</p><label className="field-label" htmlFor="language-select">{t('chooseLanguage')}</label><select id="language-select" value={language} onChange={(event) => setLanguage(event.target.value)}><option value="en">English</option><option value="fr">Français</option><option value="ar">العربية</option></select></article>
                            <article className="utility-card"><h2>{t('appearance')}</h2><p>Set the visual theme for every page.</p><div className="choice-row"><button type="button" className={theme === 'dark' ? 'choice-button selected' : 'choice-button'} aria-pressed={theme === 'dark'} onClick={() => setTheme('dark')}>◐ {t('darkMode')}</button><button type="button" className={theme === 'light' ? 'choice-button selected' : 'choice-button'} aria-pressed={theme === 'light'} onClick={() => setTheme('light')}>☼ {t('lightMode')}</button></div></article>
                            <article className="utility-card"><h2>{t('notificationsSettings')}</h2><p>Only Jira connection alerts are currently supported.</p><PreferenceRow title={t('simulationNotifications')} detail="No simulation completion event is available yet." unavailable /><PreferenceRow title={t('updatesNotifications')} detail="The app has no update notification service." unavailable /><PreferenceRow title={t('jiraNotifications')} detail="Show an alert when Jira project loading reports a connection error." checked={jiraAlerts} onChange={setJiraAlerts} /></article>
                            <article className="utility-card"><h2>{t('accountPreferences')}</h2><h3>{t('accountInfo')}</h3>{IS_FORGE_CONTEXT && accountContext ? <dl className="account-details"><div><dt>{t('jiraAccount')}</dt><dd>{accountContext.accountId || t('notAvailable')}</dd></div><div><dt>{t('jiraSite')}</dt><dd>{accountContext.siteUrl || t('notAvailable')}</dd></div></dl> : <p>{t('previewAccount')}</p>}<h3>{t('defaultSimulation')}</h3><label className="field-label" htmlFor="focus-select">{t('defaultLens')}</label><select id="focus-select" value={defaultFocus} onChange={(event) => setDefaultFocus(event.target.value)}><option value="balanced">{t('balanced')}</option><option value="risk">{t('riskAware')}</option><option value="opportunity">{t('opportunityFocused')}</option></select><p className="fine-print">{t('futurePreferenceNote')}</p><button type="button" className="secondary-button" onClick={() => { setLanguage('en'); setTheme('dark'); }}>{t('resetPreferences')}</button></article>
                            <article className="utility-card privacy-card"><h2>{t('privacyTitle')}</h2><p>{t('privacyBody')}</p></article>
                            <article className="utility-card"><h2>Jira connection</h2><ConnectionStatus loading={projectsLoading} error={projectsError} local={IS_LOCAL_PREVIEW} t={t} /></article>
                        </div>
                    </section> : <section className="utility-page help-page" aria-labelledby="help-title">
                        <div className="utility-heading"><p className="eyebrow">PARALLEL · GUIDE</p><h1 id="help-title">{t('helpTitle')}</h1><p>{t('helpIntro')}</p></div>
                        <div className="help-layout">
                            <article className="utility-card"><h2>{t('gettingStarted')}</h2><ol className="steps-list">{[t('stepOne'), t('stepTwo'), t('stepThree'), t('stepFour')].map((step, index) => <li key={step}><span>{String(index + 1).padStart(2, '0')}</span>{step}</li>)}</ol></article>
                            <article className="utility-card"><h2>{t('howWorks')}</h2><div className="process-flow">{[t('baseline'), t('universeA'), t('universeB'), t('simulation'), t('comparisonStep')].map((step, index) => <div className="process-step" key={step}><span>{index === 0 ? '◈' : index === 1 ? 'A' : index === 2 ? 'B' : index === 3 ? '✦' : '↔'}</span><b>{step}</b></div>)}</div><p>Start with the current project context, explore two possible paths, then compare their outcomes.</p></article>
                            <article className="utility-card faq-card"><h2>{t('faq')}</h2>{[['faqButterflyQ','faqButterflyA'],['faqUniverseQ','faqUniverseA'],['faqJiraQ','faqJiraA'],['faqSimulationQ','faqSimulationA'],['faqDataQ','faqDataA']].map(([q,a]) => <details key={q}><summary>{t(q)}</summary><p>{t(a)}</p></details>)}</article>
                            <article className="utility-card support-card"><h2>{t('contactSupport')}</h2><p>{t('supportIntro')}</p><form onSubmit={(event) => { event.preventDefault(); setSupportNotice(t('supportNotSent')); }}><div className="form-pair"><label>{t('name')}<input name="name" required autoComplete="name" /></label><label>{t('email')}<input type="email" name="email" required autoComplete="email" /></label></div><label>{t('category')}<select name="category"><option>{t('categoryBug')}</option><option>{t('categoryAccount')}</option><option>{t('categoryFeedback')}</option><option>{t('categoryOther')}</option></select></label><label>{t('subject')}<input name="subject" required /></label><label>{t('message')}<textarea name="message" rows="5" required /></label><button className="primary-button" type="submit">{t('submitSupport')} <span aria-hidden="true">→</span></button>{supportNotice && <p className="support-not-sent" role="status">{supportNotice}</p>}</form></article>
                            <article className="utility-card about-card"><h2>{t('about')}</h2><p>{t('aboutBody')}</p><div className="about-meta"><span>{t('version')} <b>{appPackage.version}</b></span><span>{t('credits')} <b>PARALLEL team</b></span></div><h3>{t('privacyTitle')}</h3><p>{t('privacyBody')}</p><h3>Jira connection</h3><ConnectionStatus loading={projectsLoading} error={projectsError} local={IS_LOCAL_PREVIEW} t={t} /></article>
                        </div>
                    </section>
                ) : isChoosingProject ? (
                    <><section className="choose-heading"><p className="eyebrow">NEXT STEP</p><h1>Choose a Jira project</h1><p>Select a project to open its workspace and continue.</p></section>{projectPanel}</>
                ) : (
                    <>
                        <section className="hero" aria-labelledby="hero-title"><div className="hero-copy"><p className="eyebrow">{t('heroEyebrow')}</p><h1 id="hero-title">One project.<br /><span>Two possible futures.</span></h1><p className="hero-description">{t('heroDescription')}</p><button type="button" className="primary-button" onClick={() => showProjects(true)}>{t('startSimulation')} <span aria-hidden="true">→</span></button></div><div className="hero-pagination" aria-hidden="true"><i className="selected" /><i /><i /><i /></div></section>
                        <section className="stats-grid" aria-label="Workspace statistics">{dashboardStats.map((stat) => <article className="stat-card" key={stat.title}><div className={`stat-icon stat-icon-${stat.icon}`} aria-hidden="true">{stat.icon === 'projects' ? '▰' : stat.icon === 'simulations' ? '⌘' : stat.icon === 'track' ? '✓' : '◷'}</div><div className="stat-copy"><strong>{stat.value}</strong><span>{stat.title}</span><small>{stat.detail}</small></div></article>)}</section>
                        <div className="dashboard-columns">{projectPanel}<section className="content-panel simulations-panel" id="recent-simulations" aria-labelledby="recent-title"><div className="panel-heading"><div className="panel-title-wrap"><span className="section-star history-mark" aria-hidden="true">◷</span><div><h2 id="recent-title">Recent Simulations</h2><p>{IS_LOCAL_PREVIEW ? 'Sample scenarios · local preview' : 'Your latest decision scenarios'}</p></div></div><button type="button" className="text-link" onClick={showSimulations}>View all <span aria-hidden="true">→</span></button></div>
                            {IS_LOCAL_PREVIEW ? <div className="simulation-list">{PREVIEW_SIMULATIONS.map((simulation, index) => <article className="simulation-row" key={simulation.id}><div className={`simulation-thumb simulation-thumb-${index}`} role="img" aria-label="Sample future cityscape thumbnail" /><div className="simulation-info"><h3>{simulation.title}</h3><p>{simulation.date} <span>· Sample</span></p></div><span className={`simulation-status ${simulation.tone}`}>{simulation.status}</span><button type="button" className="row-more" aria-label={`More options for ${simulation.title}`}>···</button></article>)}</div> : <div className="simulations-empty"><span className="empty-orbit" aria-hidden="true">✦</span><h3>No simulations yet</h3><p>Completed and in-progress simulations will appear here.</p><button type="button" className="empty-link" onClick={() => showProjects(true)}>Choose a project to begin <span aria-hidden="true">→</span></button></div>}
                        </section></div>
                    </>
                )}
                <footer className="footer"><span>PARALLEL <i>·</i> One project. Two possible futures.</span><span>{IS_LOCAL_PREVIEW ? 'Preview data is sample data' : 'Connected to Jira'}</span></footer>
            </main>
        </div>
    );
}
export default App;




