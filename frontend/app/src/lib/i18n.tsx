import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'

/**
 * Lightweight site-wide language layer.
 *
 * The public chrome (navigation, mobile drawer, footer, home sections and the
 * main calls to action) is translated here. Content held in the database
 * (announcements, lessons, hadith) keeps its own language — this layer never
 * invents a translation for source material.
 */

export type LangCode =
  | 'en' | 'ha' | 'fr' | 'ar' | 'ig' | 'yo' | 'de' | 'ru' | 'es' | 'zh'
  | 'sw' | 'pt' | 'tr' | 'ur' | 'id' | 'ms' | 'bn' | 'hi'

export interface LanguageOption {
  code: LangCode
  label: string
  english: string
  flag: string
  rtl?: boolean
}

export const LANGUAGES: LanguageOption[] = [
  { code: 'en', label: 'English', english: 'English', flag: '🇬🇧' },
  { code: 'ha', label: 'Hausa', english: 'Hausa', flag: '🇳🇬' },
  { code: 'fr', label: 'Français', english: 'French', flag: '🇫🇷' },
  { code: 'ar', label: 'العربية', english: 'Arabic', flag: '🇸🇦', rtl: true },
  { code: 'ig', label: 'Igbo', english: 'Igbo', flag: '🇳🇬' },
  { code: 'yo', label: 'Yorùbá', english: 'Yoruba', flag: '🇳🇬' },
  { code: 'de', label: 'Deutsch', english: 'German', flag: '🇩🇪' },
  { code: 'ru', label: 'Русский', english: 'Russian', flag: '🇷🇺' },
  { code: 'es', label: 'Español', english: 'Spanish', flag: '🇪🇸' },
  { code: 'zh', label: '中文', english: 'Chinese', flag: '🇨🇳' },
  { code: 'sw', label: 'Kiswahili', english: 'Swahili', flag: '🇰🇪' },
  { code: 'pt', label: 'Português', english: 'Portuguese', flag: '🇵🇹' },
  { code: 'tr', label: 'Türkçe', english: 'Turkish', flag: '🇹🇷' },
  { code: 'ur', label: 'اردو', english: 'Urdu', flag: '🇵🇰', rtl: true },
  { code: 'id', label: 'Bahasa Indonesia', english: 'Indonesian', flag: '🇮🇩' },
  { code: 'ms', label: 'Bahasa Melayu', english: 'Malay', flag: '🇲🇾' },
  { code: 'bn', label: 'বাংলা', english: 'Bengali', flag: '🇧🇩' },
  { code: 'hi', label: 'हिन्दी', english: 'Hindi', flag: '🇮🇳' },
]

const STORAGE_KEY = 'namets.lang'

type Dict = Record<string, string>

const HA: Dict = {
  Home: 'Gida', About: 'Game da mu', Announcements: 'Sanarwa', Events: 'Abubuwan da suka faru',
  Academics: 'Ilimi', 'Islam Center': 'Cibiyar Musulunci', 'Lost & Found': 'Abin da ya ɓace',
  Business: 'Kasuwanci', Gallery: 'Hotuna', Mosque: 'Masallaci', 'Prayer Times': 'Lokutan Sallah',
  Contact: 'Tuntuɓa', Developers: 'Masu haɓakawa', 'Student Guide': 'Jagorar ɗalibi',
  'About NAMETS': 'Game da NAMETS', Executives: 'Shugabanni', Patrons: 'Mataimaka',
  Tutorials: 'Darussa', Islamiyya: 'Islamiyya', 'CBT Test': 'Jarrabawar CBT',
  'Competition Results': 'Sakamakon gasa', 'More Resources': 'Ƙarin kayan aiki', Library: 'Ɗakin karatu',
  'Islam Hub': 'Babbar Cibiyar Musulunci', Hadith: 'Hadisi', 'Duas & Dhikr': 'Addu’o’i da zikiri',
  'Study Hub': 'Cibiyar Karatu', 'Learning Paths': 'Hanyoyin koyo', Miracles: 'Mu’ujizai',
  'Miracles of the Quran': 'Mu’ujizan Alƙur’ani', 'Sirah & History': 'Sira da tarihi',
  'The Prophets': 'Annabawa', 'Sources & Credits': 'Madogara da godiya',
  'Join NAMETS': 'Shiga NAMETS', 'Sign in': 'Shiga', 'Sign In': 'Shiga', 'Sign out': 'Fita',
  Dashboard: 'Allon kulawa', 'My Dashboard': 'Allona', Profile: 'Bayanin kai', Settings: 'Saituna',
  'Create account': 'Ƙirƙiri asusu', Register: 'Yi rajista', 'Complete Profile': 'Cika bayanin kai',
  'Assalamu Alaikum': 'Assalamu Alaikum',
  'Sign in for your dashboard, results & reminders': 'Shiga don allonka, sakamako da tunatarwa',
  Explore: 'Bincike', Students: 'Ɗalibai', Account: 'Asusu',
  'The university-based Islamic student association fostering community, knowledge, and faith in Ahmadu Bello University, Zaria.':
    'Ƙungiyar ɗaliban Musulunci a jami’a da ke ƙarfafa al’umma, ilimi da imani a Jami’ar Ahmadu Bello, Zaria.',
  'Sign in for your dashboard': 'Shiga don allonka',
  'All rights reserved.': 'Duk haƙƙoƙi a tanade suke.',
  'Technology for Creative Islamic Life': 'Fasaha don rayuwar Musulunci mai ƙirƙira',
  'Learning, worship, business and community — every part of the association, one click away.':
    'Ilimi, ibada, kasuwanci da al’umma — kowane sashe na ƙungiyar, danna ɗaya kawai.',
  'Worship & Islamic learning': 'Ibada da ilimin Musulunci',
  'Academics & growth': 'Ilimi da haɓakawa',
  'Community & media': 'Al’umma da kafofin watsa labarai',
  'Your workspace': 'Wurin aikinka',
  'Find a page or tool…': 'Nemo shafi ko kayan aiki…',
  'Stay Updated': 'Kasance da sabbin labarai',
  'Subscribe to receive notifications about announcements, events, and prayer time changes.':
    'Yi rajista don samun sanarwa game da sanarwa, abubuwan da suka faru da canjin lokutan sallah.',
  Subscribe: 'Yi rijista',
  'Prayer time changes': 'Canjin lokutan sallah', 'Your email address': 'Adireshin imel ɗinka',
  'We respect your privacy.': 'Muna mutunta sirrinka.',
  'Unsubscribe': 'Fita daga rajista', 'at any time.': 'a kowane lokaci.',
  'A place of worship, learning and community': 'Wurin ibada, ilimi da al’umma',
  'Visit the mosque page': 'Ziyarci shafin masallaci', 'View mosque details': 'Duba bayanin masallaci',
  'Academic Excellence': 'Ƙwararrun Ilimi',
  'Balance University Success': 'Daidaita Nasara a Jami’a',
  'with Spiritual Growth': 'da Ci gaban Ruhaniya',
  'Peer-led tutorials, structured Islamiyya classes, practice tests, an e-library, and competition results.':
    'Darussa na ƴan uwa, azuzuwan Islamiyya, jarrabawar horo, ɗakin karatu na dijital da sakamakon gasa.',
  'Explore Academics': 'Bincika Ilimi',
  'Business & Services': 'Kasuwanci da Ayyuka',
  'Everything NAMETS Offers,': 'Duk abin da NAMETS ke bayarwa,',
  'In One Place': 'A Wuri Ɗaya',
  'Browse our shop, claim free items, book events, purchase forms, support our mission, and track your orders.':
    'Duba shagunarmu, karɓi kyauta, yi rajistar abubuwan da suka faru, sayi fom, tallafa wa manufarmu, kuma bi diddigin oda.',
  'Visit Business Hub': 'Ziyarci Cibiyar Kasuwanci',
  'NAMETS E-Library': 'Ɗakin Karatu na NAMETS',
  'Books, References': 'Littattafai, Madogara',
  '& Digital Resources': 'da Kayan Dijital',
  'Browse our growing collection of academic books, Islamic references, and study materials. Download instantly — free and open to all.':
    'Duba tarin littattafan ilimi, madogaran Musulunci da kayan karatu. Sauke nan take — kyauta kuma a buɗe ga kowa.',
  'Enter Library': 'Shiga Ɗakin Karatu',
  'Verse of the Day': 'Ayar Yau', 'Guided by the Quran': 'Alƙur’ani shi ne jagora',
  'Read in the Islam Center →': 'Karanta a Cibiyar Musulunci →',
  'Explore NAMETS': 'Bincika NAMETS', 'Recent Moments': 'Hotuna na baya-bayan nan',
  'View Full Gallery →': 'Duba Dukan Hotuna →', 'Upcoming Events': 'Abubuwan da ke tafe',
  'View All Events →': 'Duba Duk Abubuwan da Suka Faru →',
  'View All Announcements →': 'Duba Duk Sanarwa →',
  'Support Our Causes': 'Tallafa wa Manufofinmu', 'View All Donations →': 'Duba Duk Gudummawar →',
  'Our Patrons': 'Mataimakanmu', 'View All Patrons': 'Duba Duk Mataimaka',
  'Get involved': 'Shiga cikin ayyukanmu', 'Ways to belong and serve': 'Hanyoyin shiga da yin hidima',
  'Become a member': 'Zama memba', 'Volunteer with us': 'Yi aikin sa kai tare da mu',
  'Ask a question': 'Yi tambaya', 'Partner with NAMETS': 'Yi haɗin gwiwa da NAMETS',
  'Join a community of students growing in faith, knowledge and service at ABU Zaria.':
    'Shiga al’ummar ɗalibai masu girma a imani, ilimi da hidima a ABU Zaria.',
  'Lend a hand at events, media, welfare and the Islam Center. Every skill matters.':
    'Ba da gudummawar hannu a abubuwan da suka faru, watsa labarai, jindadi da Cibiyar Musulunci.',
  'Puzzles about faith, study or life? Send them to our executives and scholars.':
    'Tambayoyi game da imani, karatu ko rayuwa? Aika su zuwa ga shugabanninmu da malamai.',
  'Advertise, sponsor a programme, or offer a service to the NAMETS community.':
    'Tallata, dauki nauyin shiri, ko bayar da hidima ga al’ummar NAMETS.',
  'Open the Islam Center': 'Buɗe Cibiyar Musulunci',
  'Explore Miracles': 'Bincika Mu’ujizai',
  'Ask a question →': 'Yi tambaya →', 'Volunteer →': 'Yi aikin sa kai →',
  'Join NAMETS →': 'Shiga NAMETS →', 'Partner with us →': 'Yi haɗin gwiwa da mu →',
  'Read More': 'Karanta Ƙari', 'Details': 'Bayanai', 'Learn More': 'Ƙara Koyo',
}

const FR: Dict = {
  Home: 'Accueil', About: 'À propos', Announcements: 'Annonces', Events: 'Événements',
  Academics: 'Académique', 'Islam Center': 'Centre Islamique', 'Lost & Found': 'Objets trouvés',
  Business: 'Entreprise', Gallery: 'Galerie', Mosque: 'Mosquée', 'Prayer Times': 'Horaires de prière',
  Contact: 'Contact', Developers: 'Développeurs', 'Student Guide': 'Guide étudiant',
  'About NAMETS': 'À propos de NAMETS', Executives: 'Bureau exécutif', Patrons: 'Bienfaiteurs',
  Tutorials: 'Tutoriels', Islamiyya: 'Islamiyya', 'CBT Test': 'Test QCM',
  'Competition Results': 'Résultats des concours', 'More Resources': 'Plus de ressources', Library: 'Bibliothèque',
  'Islam Hub': 'Hub Islamique', Hadith: 'Hadith', 'Duas & Dhikr': 'Douas & Dhikr',
  'Study Hub': 'Pôle d’étude', 'Learning Paths': 'Parcours d’apprentissage', Miracles: 'Miracles',
  'Miracles of the Quran': 'Miracles du Coran', 'Sirah & History': 'Sira & Histoire',
  'The Prophets': 'Les Prophètes', 'Sources & Credits': 'Sources & crédits',
  'Join NAMETS': 'Rejoindre NAMETS', 'Sign in': 'Connexion', 'Sign In': 'Connexion', 'Sign out': 'Déconnexion',
  Dashboard: 'Tableau de bord', 'My Dashboard': 'Mon tableau de bord', Profile: 'Profil', Settings: 'Paramètres',
  'Create account': 'Créer un compte', Register: 'S’inscrire', 'Complete Profile': 'Compléter le profil',
  'Assalamu Alaikum': 'Assalamou Alaïkoum',
  'Sign in for your dashboard, results & reminders': 'Connectez-vous pour votre tableau de bord, résultats et rappels',
  Explore: 'Explorer', Students: 'Étudiants', Account: 'Compte',
  'The university-based Islamic student association fostering community, knowledge, and faith in Ahmadu Bello University, Zaria.':
    'L’association islamique étudiante universitaire qui favorise la communauté, le savoir et la foi à l’Université Ahmadu Bello, Zaria.',
  'Sign in for your dashboard': 'Connectez-vous pour votre tableau de bord',
  'All rights reserved.': 'Tous droits réservés.',
  'Technology for Creative Islamic Life': 'La technologie au service d’une vie islamique créative',
  'Learning, worship, business and community — every part of the association, one click away.':
    'Apprentissage, culte, affaires et communauté — chaque pan de l’association à portée de clic.',
  'Worship & Islamic learning': 'Culte et savoir islamique',
  'Academics & growth': 'Études et progression',
  'Community & media': 'Communauté et médias',
  'Your workspace': 'Votre espace de travail',
  'Find a page or tool…': 'Trouver une page ou un outil…',
  'Stay Updated': 'Restez informé',
  'Subscribe to receive notifications about announcements, events, and prayer time changes.':
    'Abonnez-vous pour recevoir les annonces, les événements et les changements d’horaires de prière.',
  Subscribe: 'S’abonner', 'Prayer time changes': 'Changements d’horaires de prière',
  'Your email address': 'Votre adresse e-mail', 'We respect your privacy.': 'Nous respectons votre vie privée.',
  Unsubscribe: 'Se désabonner', 'at any time.': 'à tout moment.',
  'A place of worship, learning and community': 'Un lieu de culte, d’apprentissage et de communauté',
  'Visit the mosque page': 'Visiter la page de la mosquée', 'View mosque details': 'Voir les détails de la mosquée',
  'Academic Excellence': 'Excellence académique',
  'Balance University Success': 'Concilier la réussite universitaire', 'with Spiritual Growth': 'et la croissance spirituelle',
  'Peer-led tutorials, structured Islamiyya classes, practice tests, an e-library, and competition results.':
    'Tutoriels entre pairs, cours d’Islamiyya structurés, tests d’entraînement, bibliothèque numérique et résultats des concours.',
  'Explore Academics': 'Explorer le volet académique',
  'Business & Services': 'Entreprise et services',
  'Everything NAMETS Offers,': 'Tout ce que NAMETS propose,', 'In One Place': 'au même endroit',
  'Browse our shop, claim free items, book events, purchase forms, support our mission, and track your orders.':
    'Parcourez la boutique, réclamez des articles gratuits, réservez des événements, achetez des formulaires, soutenez notre mission et suivez vos commandes.',
  'Visit Business Hub': 'Visiter le pôle entreprise',
  'NAMETS E-Library': 'Bibliothèque numérique NAMETS',
  'Books, References': 'Livres, références', '& Digital Resources': 'et ressources numériques',
  'Browse our growing collection of academic books, Islamic references, and study materials. Download instantly — free and open to all.':
    'Parcourez notre collection croissante de livres académiques, références islamiques et supports d’étude. Téléchargement immédiat — gratuit et ouvert à tous.',
  'Enter Library': 'Entrer dans la bibliothèque',
  'Verse of the Day': 'Verset du jour', 'Guided by the Quran': 'Guidé par le Coran',
  'Read in the Islam Center →': 'Lire dans le Centre Islamique →',
  'Explore NAMETS': 'Explorer NAMETS', 'Recent Moments': 'Moments récents',
  'View Full Gallery →': 'Voir toute la galerie →', 'Upcoming Events': 'Événements à venir',
  'View All Events →': 'Voir tous les événements →', 'View All Announcements →': 'Voir toutes les annonces →',
  'Support Our Causes': 'Soutenir nos causes', 'View All Donations →': 'Voir tous les dons →',
  'Our Patrons': 'Nos bienfaiteurs', 'View All Patrons': 'Voir tous les bienfaiteurs',
  'Get involved': 'S’impliquer', 'Ways to belong and serve': 'Des façons d’appartenir et de servir',
  'Become a member': 'Devenir membre', 'Volunteer with us': 'Faire du bénévolat',
  'Ask a question': 'Poser une question', 'Partner with NAMETS': 'Devenir partenaire de NAMETS',
  'Join a community of students growing in faith, knowledge and service at ABU Zaria.':
    'Rejoignez une communauté d’étudiants qui grandissent dans la foi, le savoir et le service à ABU Zaria.',
  'Lend a hand at events, media, welfare and the Islam Center. Every skill matters.':
    'Donnez un coup de main aux événements, médias, action sociale et Centre Islamique. Chaque talent compte.',
  'Puzzles about faith, study or life? Send them to our executives and scholars.':
    'Des questions sur la foi, les études ou la vie ? Envoyez-les à nos responsables et savants.',
  'Advertise, sponsor a programme, or offer a service to the NAMETS community.':
    'Faites de la publicité, parrainez un programme ou proposez un service à la communauté NAMETS.',
  'Open the Islam Center': 'Ouvrir le Centre Islamique', 'Explore Miracles': 'Explorer les miracles',
  'Ask a question →': 'Poser une question →', 'Volunteer →': 'Bénévolat →',
  'Join NAMETS →': 'Rejoindre NAMETS →', 'Partner with us →': 'Devenir partenaire →',
  'Read More': 'Lire la suite', Details: 'Détails', 'Learn More': 'En savoir plus',
}

const AR: Dict = {
  Home: 'الرئيسية', About: 'نبذة عنا', Announcements: 'الإعلانات', Events: 'الفعاليات',
  Academics: 'الأكاديميات', 'Islam Center': 'المركز الإسلامي', 'Lost & Found': 'المفقودات',
  Business: 'الأعمال', Gallery: 'معرض الصور', Mosque: 'المسجد', 'Prayer Times': 'مواقيت الصلاة',
  Contact: 'اتصل بنا', Developers: 'المطوّرون', 'Student Guide': 'دليل الطالب',
  'About NAMETS': 'عن NAMETS', Executives: 'الهيئة التنفيذية', Patrons: 'الرعاة',
  Tutorials: 'الدروس', Islamiyya: 'الإسلامية', 'CBT Test': 'اختبار CBT',
  'Competition Results': 'نتائج المسابقات', 'More Resources': 'مزيد من الموارد', Library: 'المكتبة',
  'Islam Hub': 'بوابة الإسلام', Hadith: 'الحديث', 'Duas & Dhikr': 'الأدعية والأذكار',
  'Study Hub': 'مركز الدراسة', 'Learning Paths': 'مسارات التعلم', Miracles: 'المعجزات',
  'Miracles of the Quran': 'معجزات القرآن', 'Sirah & History': 'السيرة والتاريخ',
  'The Prophets': 'الأنبياء', 'Sources & Credits': 'المصادر والشكر',
  'Join NAMETS': 'انضم إلى NAMETS', 'Sign in': 'تسجيل الدخول', 'Sign In': 'تسجيل الدخول', 'Sign out': 'تسجيل الخروج',
  Dashboard: 'لوحة التحكم', 'My Dashboard': 'لوحتي', Profile: 'الملف الشخصي', Settings: 'الإعدادات',
  'Create account': 'إنشاء حساب', Register: 'التسجيل', 'Complete Profile': 'إكمال الملف الشخصي',
  'Assalamu Alaikum': 'السلام عليكم',
  'Sign in for your dashboard, results & reminders': 'سجّل الدخول للوحة التحكم والنتائج والتذكيرات',
  Explore: 'استكشف', Students: 'الطلاب', Account: 'الحساب',
  'The university-based Islamic student association fostering community, knowledge, and faith in Ahmadu Bello University, Zaria.':
    'الجمعية الطلابية الإسلامية الجامعية التي تعزّز المجتمع والمعرفة والإيمان في جامعة أحمدو بلو بزاريا.',
  'Sign in for your dashboard': 'سجّل الدخول للوحة التحكم',
  'All rights reserved.': 'جميع الحقوق محفوظة.',
  'Technology for Creative Islamic Life': 'التقنية لحياة إسلامية إبداعية',
  'Learning, worship, business and community — every part of the association, one click away.':
    'التعلم والعبادة والأعمال والمجتمع — كل أقسام الجمعية على بُعد نقرة واحدة.',
  'Worship & Islamic learning': 'العبادة والتعلم الإسلامي',
  'Academics & growth': 'الدراسة والنمو',
  'Community & media': 'المجتمع والإعلام',
  'Your workspace': 'مساحة عملك',
  'Find a page or tool…': 'ابحث عن صفحة أو أداة…',
  'Stay Updated': 'ابقَ على اطلاع',
  'Subscribe to receive notifications about announcements, events, and prayer time changes.':
    'اشترك لتصلك الإعلانات والفعاليات وتغييرات مواقيت الصلاة.',
  Subscribe: 'اشترك', 'Prayer time changes': 'تغييرات مواقيت الصلاة',
  'Your email address': 'بريدك الإلكتروني', 'We respect your privacy.': 'نحن نحترم خصوصيتك.',
  Unsubscribe: 'إلغاء الاشتراك', 'at any time.': 'في أي وقت.',
  'A place of worship, learning and community': 'مكان للعبادة والتعلم والمجتمع',
  'Visit the mosque page': 'زيارة صفحة المسجد', 'View mosque details': 'عرض تفاصيل المسجد',
  'Academic Excellence': 'التميّز الأكاديمي',
  'Balance University Success': 'وازن بين نجاحك الجامعي', 'with Spiritual Growth': 'ونموّك الروحي',
  'Peer-led tutorials, structured Islamiyya classes, practice tests, an e-library, and competition results.':
    'دروس يقودها الطلاب، وحلقات إسلامية منظّمة، واختبارات تدريبية، ومكتبة إلكترونية، ونتائج المسابقات.',
  'Explore Academics': 'استكشف الأكاديميات',
  'Business & Services': 'الأعمال والخدمات',
  'Everything NAMETS Offers,': 'كل ما تقدّمه NAMETS،', 'In One Place': 'في مكان واحد',
  'Browse our shop, claim free items, book events, purchase forms, support our mission, and track your orders.':
    'تصفّح متجرنا، واحصل على العناصر المجانية، واحجز الفعاليات، واشترِ النماذج، وادعم رسالتنا، وتابع طلباتك.',
  'Visit Business Hub': 'زيارة مركز الأعمال',
  'NAMETS E-Library': 'مكتبة NAMETS الإلكترونية',
  'Books, References': 'كتب ومراجع', '& Digital Resources': 'وموارد رقمية',
  'Browse our growing collection of academic books, Islamic references, and study materials. Download instantly — free and open to all.':
    'تصفّح مجموعتنا المتنامية من الكتب الأكاديمية والمراجع الإسلامية ومواد الدراسة. حمّل فورًا — مجانًا ومتاحًا للجميع.',
  'Enter Library': 'ادخل المكتبة',
  'Verse of the Day': 'آية اليوم', 'Guided by the Quran': 'بهدى القرآن',
  'Read in the Islam Center →': 'اقرأ في المركز الإسلامي →',
  'Explore NAMETS': 'استكشف NAMETS', 'Recent Moments': 'لحظات حديثة',
  'View Full Gallery →': 'عرض المعرض كاملًا →', 'Upcoming Events': 'الفعاليات القادمة',
  'View All Events →': 'عرض كل الفعاليات →', 'View All Announcements →': 'عرض كل الإعلانات →',
  'Support Our Causes': 'ادعم قضايانا', 'View All Donations →': 'عرض كل التبرعات →',
  'Our Patrons': 'رعاتنا', 'View All Patrons': 'عرض كل الرعاة',
  'Get involved': 'شارك معنا', 'Ways to belong and serve': 'طرق للانتماء والخدمة',
  'Become a member': 'كن عضوًا', 'Volunteer with us': 'تطوّع معنا',
  'Ask a question': 'اطرح سؤالًا', 'Partner with NAMETS': 'كن شريكًا لـ NAMETS',
  'Join a community of students growing in faith, knowledge and service at ABU Zaria.':
    'انضم إلى مجتمع من الطلاب ينمون في الإيمان والمعرفة والخدمة في جامعة ABU زاريا.',
  'Lend a hand at events, media, welfare and the Islam Center. Every skill matters.':
    'ساهم في الفعاليات والإعلام والرعاية الاجتماعية والمركز الإسلامي. كل مهارة مهمة.',
  'Puzzles about faith, study or life? Send them to our executives and scholars.':
    'لديك أسئلة عن الإيمان أو الدراسة أو الحياة؟ أرسلها إلى قادتنا وعلمائنا.',
  'Advertise, sponsor a programme, or offer a service to the NAMETS community.':
    'أعلن، أو ارعَ برنامجًا، أو قدّم خدمة لمجتمع NAMETS.',
  'Open the Islam Center': 'افتح المركز الإسلامي', 'Explore Miracles': 'استكشف المعجزات',
  'Ask a question →': 'اطرح سؤالًا →', 'Volunteer →': 'تطوّع →',
  'Join NAMETS →': 'انضم إلى NAMETS →', 'Partner with us →': 'كن شريكًا →',
  'Read More': 'اقرأ المزيد', Details: 'التفاصيل', 'Learn More': 'اعرف المزيد',
}

const IG: Dict = {
  Home: 'Ụlọ', About: 'Maka anyị', Announcements: 'Mkpọsa', Events: 'Mmelụ anya',
  Academics: 'Agụmakwụkwọ', 'Islam Center': 'Ebe Alakụba', 'Lost & Found': 'Ihe furu efu',
  Business: 'Azụmahịa', Gallery: 'Foto', Mosque: 'Ụlọ ekpere', 'Prayer Times': 'Oge ekpere',
  Contact: 'Kpọtụrụ anyị', Developers: 'Ndị mmepe', 'Student Guide': 'Nduzi nwa akwụkwọ',
  'About NAMETS': 'Maka NAMETS', Executives: 'Ndị isi', Patrons: 'Ndị na-akwado',
  Tutorials: 'Nkuzi', Islamiyya: 'Islamiyya', 'CBT Test': 'Ule CBT',
  'Competition Results': 'Nsonaazụ asọmpi', 'More Resources': 'Ihe ndị ọzọ', Library: 'Ọbá akwụkwọ',
  'Islam Hub': 'Ebe Alakụba', Hadith: 'Hadith', 'Duas & Dhikr': 'Ekpere na Dhikr',
  'Study Hub': 'Ebe ịmụ ihe', 'Learning Paths': 'Ụzọ mmụta', Miracles: 'Ihe ịtụnanya',
  'Miracles of the Quran': 'Ihe ịtụnanya nke Quran', 'Sirah & History': 'Sirah na Akụkọ ihe mere eme',
  'The Prophets': 'Ndị amụma', 'Sources & Credits': 'Isi mmalite na ekele',
  'Join NAMETS': 'Sonye NAMETS', 'Sign in': 'Banye', 'Sign In': 'Banye', 'Sign out': 'Pụọ',
  Dashboard: 'Ebe njikwa', 'My Dashboard': 'Ebe njikwa m', Profile: 'Profaịlụ', Settings: 'Ntọala',
  'Create account': 'Mepụta akaụntụ', Register: 'Deba aha', 'Complete Profile': 'Mejupụta profaịlụ',
  'Assalamu Alaikum': 'Assalamu Alaikum',
  'Sign in for your dashboard, results & reminders': 'Banye maka njikwa, nsonaazụ na ncheta gị',
  Explore: 'Nyochaa', Students: 'Ụmụ akwụkwọ', Account: 'Akaụntụ',
  'The university-based Islamic student association fostering community, knowledge, and faith in Ahmadu Bello University, Zaria.':
    'Otu ụmụ akwụkwọ Alakụba nke mahadum na-akwalite obodo, ihe ọmụma na okwukwe na Mahadum Ahmadu Bello, Zaria.',
  'All rights reserved.': 'Ikike niile echekwara.',
  'Stay Updated': 'Nọgide na-enweta ozi', Subscribe: 'Deba aha',
  'A place of worship, learning and community': 'Ebe ekpere, mmụta na obodo',
  'Become a member': 'Bụrụ onye otu', 'Volunteer with us': 'Sọpụrụ anyị ọrụ',
  'Ask a question': 'Jụọ ajụjụ', 'Partner with NAMETS': 'Soro NAMETS jikọọ aka',
  'Get involved': 'Sonye aka', 'Ways to belong and serve': 'Ụzọ isonye na ije ozi',
  'Open the Islam Center': 'Mepee Ebe Alakụba', 'Explore Miracles': 'Nyochaa ihe ịtụnanya',
  'Read More': 'Gụkwuo', Details: 'Nkọwa', 'Learn More': 'Mụtakwuo',
}

const YO: Dict = {
  Home: 'Ile', About: 'Nipa wa', Announcements: 'Ìkéde', Events: 'Àwọn ìṣẹ̀lẹ̀',
  Academics: 'Ẹ̀kọ́', 'Islam Center': 'Ilé Ìmọ̀ Islam', 'Lost & Found': 'Ohun tí ó sọnù',
  Business: 'Òwò', Gallery: 'Àwòrán', Mosque: 'Mọ́ṣáláṣí', 'Prayer Times': 'Àkókò Ìrun',
  Contact: 'Kàn sí wa', Developers: 'Àwọn olùdàgbàsókè', 'Student Guide': 'Ìtọ́sọ́nà akẹ́kọ̀ọ́',
  'About NAMETS': 'Nipa NAMETS', Executives: 'Àwọn aláṣẹ', Patrons: 'Àwọn onígbọ̀wọ́',
  Tutorials: 'Àwọn ẹ̀kọ́', Islamiyya: 'Islamiyya', 'CBT Test': 'Ìdánwò CBT',
  'Competition Results': 'Àbájáde ìdíje', 'More Resources': 'Àwọn ohun èlò míì', Library: 'Ilé ìkàwé',
  'Islam Hub': 'Ibùdó Islam', Hadith: 'Hadith', 'Duas & Dhikr': 'Àdúrà àti Dhikr',
  'Study Hub': 'Ibùdó Ìkẹ́kọ̀ọ́', 'Learning Paths': 'Àwọn ọ̀nà ẹ̀kọ́', Miracles: 'Àwọn àtẹ̀jẹ́',
  'Miracles of the Quran': 'Àwọn àtẹ̀jẹ́ Al-Qur’an', 'Sirah & History': 'Sirah àti Ìtàn',
  'The Prophets': 'Àwọn wòlíì', 'Sources & Credits': 'Àwọn orísun àti ọpẹ́',
  'Join NAMETS': 'Darapọ̀ mọ́ NAMETS', 'Sign in': 'Wọlé', 'Sign In': 'Wọlé', 'Sign out': 'Jáde',
  Dashboard: 'Pátákó ìṣàkóso', 'My Dashboard': 'Pátákó mi', Profile: 'Profáìlì', Settings: 'Ètò',
  'Create account': 'Ṣí àkọsílẹ̀', Register: 'Forúkọ sílẹ̀', 'Complete Profile': 'Parí profáìlì',
  'Assalamu Alaikum': 'Assalamu Alaikum',
  'Sign in for your dashboard, results & reminders': 'Wọlé fún pátákó rẹ, àbájáde àti ìrántí',
  Explore: 'Ṣàwárí', Students: 'Àwọn akẹ́kọ̀ọ́', Account: 'Àkọsílẹ̀',
  'The university-based Islamic student association fostering community, knowledge, and faith in Ahmadu Bello University, Zaria.':
    'Ẹgbẹ́ àwọn akẹ́kọ̀ọ́ Mùsùlùmí ti yunifásítì tí ń gbé àgbàlagbà, ìmọ̀ àti ìgbàgbọ́ lárugẹ ní Yunifásítì Ahmadu Bello, Zaria.',
  'All rights reserved.': 'Gbogbo ẹ̀tọ́ ni a ti dáàbò bò.',
  'Stay Updated': 'Máa gbọ́ ìròyìn', Subscribe: 'Forúkọ sílẹ̀', 'A place of worship, learning and community': 'Ibi ìjọsìn, ẹ̀kọ́ àti àjọṣepọ̀',
  'Become a member': 'Di ọmọ ẹgbẹ́', 'Volunteer with us': 'Yọ̀wù pẹ̀lú wa', 'Ask a question': 'Bèèrè ìbéèrè',
  'Partner with NAMETS': 'Bá NAMETS ṣiṣẹ́ pọ̀', 'Get involved': 'Kópa', 'Ways to belong and serve': 'Àwọn ọ̀nà láti kópa àti sìn',
  'Open the Islam Center': 'Ṣí Ilé Ìmọ̀ Islam', 'Explore Miracles': 'Ṣàwárí àwọn àtẹ̀jẹ́',
  'Read More': 'Kà síwájú', Details: 'Àlàyé', 'Learn More': 'Kọ́ síwájú',
}

const DE: Dict = {
  Home: 'Startseite', About: 'Über uns', Announcements: 'Ankündigungen', Events: 'Veranstaltungen',
  Academics: 'Akademisches', 'Islam Center': 'Islamisches Zentrum', 'Lost & Found': 'Fundbüro',
  Business: 'Wirtschaft', Gallery: 'Galerie', Mosque: 'Moschee', 'Prayer Times': 'Gebetszeiten',
  Contact: 'Kontakt', Developers: 'Entwickler', 'Student Guide': 'Studierendenführer',
  'About NAMETS': 'Über NAMETS', Executives: 'Vorstand', Patrons: 'Förderer',
  Tutorials: 'Tutorien', Islamiyya: 'Islamiyya', 'CBT Test': 'CBT-Test',
  'Competition Results': 'Wettbewerbsergebnisse', 'More Resources': 'Weitere Ressourcen', Library: 'Bibliothek',
  'Islam Hub': 'Islam-Hub', Hadith: 'Hadith', 'Duas & Dhikr': 'Bittgebete & Dhikr',
  'Study Hub': 'Lernzentrum', 'Learning Paths': 'Lernpfade', Miracles: 'Wunder',
  'Miracles of the Quran': 'Wunder des Korans', 'Sirah & History': 'Sira & Geschichte',
  'The Prophets': 'Die Propheten', 'Sources & Credits': 'Quellen & Danksagung',
  'Join NAMETS': 'NAMETS beitreten', 'Sign in': 'Anmelden', 'Sign In': 'Anmelden', 'Sign out': 'Abmelden',
  Dashboard: 'Dashboard', 'My Dashboard': 'Mein Dashboard', Profile: 'Profil', Settings: 'Einstellungen',
  'Create account': 'Konto erstellen', Register: 'Registrieren', 'Complete Profile': 'Profil vervollständigen',
  'Assalamu Alaikum': 'Assalamu Alaikum',
  'Sign in for your dashboard, results & reminders': 'Melden Sie sich für Dashboard, Ergebnisse & Erinnerungen an',
  Explore: 'Entdecken', Students: 'Studierende', Account: 'Konto',
  'The university-based Islamic student association fostering community, knowledge, and faith in Ahmadu Bello University, Zaria.':
    'Die islamische Hochschul-Studierendenvereinigung, die Gemeinschaft, Wissen und Glauben an der Ahmadu Bello University, Zaria, fördert.',
  'All rights reserved.': 'Alle Rechte vorbehalten.',
  'Technology for Creative Islamic Life': 'Technologie für ein kreatives islamisches Leben',
  'Learning, worship, business and community — every part of the association, one click away.':
    'Lernen, Gottesdienst, Wirtschaft und Gemeinschaft — jeder Bereich des Vereins mit einem Klick.',
  'Worship & Islamic learning': 'Gottesdienst & islamisches Lernen',
  'Academics & growth': 'Studium & Entwicklung',
  'Community & media': 'Gemeinschaft & Medien',
  'Your workspace': 'Ihr Arbeitsbereich',
  'Find a page or tool…': 'Seite oder Werkzeug finden…',
  'Stay Updated': 'Auf dem Laufenden bleiben',
  'Subscribe to receive notifications about announcements, events, and prayer time changes.':
    'Abonnieren Sie Benachrichtigungen zu Ankündigungen, Veranstaltungen und Gebetszeitenänderungen.',
  Subscribe: 'Abonnieren', 'Prayer time changes': 'Änderungen der Gebetszeiten',
  'Your email address': 'Ihre E-Mail-Adresse', 'We respect your privacy.': 'Wir respektieren Ihre Privatsphäre.',
  Unsubscribe: 'Abmelden', 'at any time.': 'jederzeit.',
  'A place of worship, learning and community': 'Ein Ort des Gebets, Lernens und der Gemeinschaft',
  'Visit the mosque page': 'Moscheeseite besuchen', 'View mosque details': 'Moscheedetails ansehen',
  'Academic Excellence': 'Akademische Exzellenz',
  'Balance University Success': 'Studienerfolg ausbalancieren', 'with Spiritual Growth': 'mit spirituellem Wachstum',
  'Peer-led tutorials, structured Islamiyya classes, practice tests, an e-library, and competition results.':
    'Peer-Tutorien, strukturierter Islamiyya-Unterricht, Übungstests, eine E-Bibliothek und Wettbewerbsergebnisse.',
  'Explore Academics': 'Akademisches entdecken',
  'Business & Services': 'Wirtschaft & Services',
  'Everything NAMETS Offers,': 'Alles, was NAMETS bietet,', 'In One Place': 'an einem Ort',
  'Browse our shop, claim free items, book events, purchase forms, support our mission, and track your orders.':
    'Stöbern Sie im Shop, fordern Sie kostenlose Artikel an, buchen Sie Veranstaltungen, kaufen Sie Formulare, unterstützen Sie unsere Mission und verfolgen Sie Ihre Bestellungen.',
  'Visit Business Hub': 'Wirtschafts-Hub besuchen',
  'NAMETS E-Library': 'NAMETS E-Bibliothek',
  'Books, References': 'Bücher, Nachschlagewerke', '& Digital Resources': '& digitale Ressourcen',
  'Browse our growing collection of academic books, Islamic references, and study materials. Download instantly — free and open to all.':
    'Entdecken Sie unsere wachsende Sammlung akademischer Bücher, islamischer Nachschlagewerke und Lernmaterialien. Sofort herunterladen — kostenlos und offen für alle.',
  'Enter Library': 'Bibliothek betreten',
  'Verse of the Day': 'Vers des Tages', 'Guided by the Quran': 'Vom Koran geführt',
  'Read in the Islam Center →': 'Im Islamischen Zentrum lesen →',
  'Explore NAMETS': 'NAMETS entdecken', 'Recent Moments': 'Aktuelle Momente',
  'View Full Gallery →': 'Gesamte Galerie ansehen →', 'Upcoming Events': 'Kommende Veranstaltungen',
  'View All Events →': 'Alle Veranstaltungen →', 'View All Announcements →': 'Alle Ankündigungen →',
  'Support Our Causes': 'Unsere Projekte unterstützen', 'View All Donations →': 'Alle Spenden →',
  'Our Patrons': 'Unsere Förderer', 'View All Patrons': 'Alle Förderer',
  'Get involved': 'Mitmachen', 'Ways to belong and serve': 'Wege dazuzugehören und zu dienen',
  'Become a member': 'Mitglied werden', 'Volunteer with us': 'Bei uns ehrenamtlich helfen',
  'Ask a question': 'Frage stellen', 'Partner with NAMETS': 'Partner von NAMETS werden',
  'Join a community of students growing in faith, knowledge and service at ABU Zaria.':
    'Werden Sie Teil einer Gemeinschaft von Studierenden, die in Glaube, Wissen und Dienst an der ABU Zaria wachsen.',
  'Lend a hand at events, media, welfare and the Islam Center. Every skill matters.':
    'Helfen Sie bei Veranstaltungen, Medien, Sozialem und dem Islamischen Zentrum. Jede Fähigkeit zählt.',
  'Puzzles about faith, study or life? Send them to our executives and scholars.':
    'Fragen zu Glaube, Studium oder Leben? Senden Sie sie an unsere Verantwortlichen und Gelehrten.',
  'Advertise, sponsor a programme, or offer a service to the NAMETS community.':
    'Werben, ein Programm sponsern oder der NAMETS-Gemeinschaft einen Service anbieten.',
  'Open the Islam Center': 'Islamisches Zentrum öffnen', 'Explore Miracles': 'Wunder entdecken',
  'Ask a question →': 'Frage stellen →', 'Volunteer →': 'Mithelfen →',
  'Join NAMETS →': 'NAMETS beitreten →', 'Partner with us →': 'Partner werden →',
  'Read More': 'Weiterlesen', Details: 'Details', 'Learn More': 'Mehr erfahren',
}

const RU: Dict = {
  Home: 'Главная', About: 'О нас', Announcements: 'Объявления', Events: 'События',
  Academics: 'Обучение', 'Islam Center': 'Исламский центр', 'Lost & Found': 'Бюро находок',
  Business: 'Бизнес', Gallery: 'Галерея', Mosque: 'Мечеть', 'Prayer Times': 'Время намаза',
  Contact: 'Контакты', Developers: 'Разработчики', 'Student Guide': 'Гид студента',
  'About NAMETS': 'О NAMETS', Executives: 'Руководство', Patrons: 'Попечители',
  Tutorials: 'Учебные занятия', Islamiyya: 'Исламийя', 'CBT Test': 'Тест CBT',
  'Competition Results': 'Результаты конкурсов', 'More Resources': 'Больше ресурсов', Library: 'Библиотека',
  'Islam Hub': 'Исламский хаб', Hadith: 'Хадисы', 'Duas & Dhikr': 'Дуа и зикр',
  'Study Hub': 'Учебный центр', 'Learning Paths': 'Учебные траектории', Miracles: 'Чудеса',
  'Miracles of the Quran': 'Чудеса Корана', 'Sirah & History': 'Сира и история',
  'The Prophets': 'Пророки', 'Sources & Credits': 'Источники и благодарности',
  'Join NAMETS': 'Вступить в NAMETS', 'Sign in': 'Войти', 'Sign In': 'Войти', 'Sign out': 'Выйти',
  Dashboard: 'Панель управления', 'My Dashboard': 'Моя панель', Profile: 'Профиль', Settings: 'Настройки',
  'Create account': 'Создать аккаунт', Register: 'Регистрация', 'Complete Profile': 'Заполнить профиль',
  'Assalamu Alaikum': 'Ассаляму алейкум',
  'Sign in for your dashboard, results & reminders': 'Войдите, чтобы видеть панель, результаты и напоминания',
  Explore: 'Обзор', Students: 'Студентам', Account: 'Аккаунт',
  'The university-based Islamic student association fostering community, knowledge, and faith in Ahmadu Bello University, Zaria.':
    'Университетская исламская студенческая ассоциация, развивающая сообщество, знания и веру в Университете Ахмаду Белло, Зария.',
  'All rights reserved.': 'Все права защищены.',
  'Technology for Creative Islamic Life': 'Технологии для созидательной исламской жизни',
  'Learning, worship, business and community — every part of the association, one click away.':
    'Учёба, поклонение, бизнес и сообщество — все разделы ассоциации в один клик.',
  'Worship & Islamic learning': 'Поклонение и исламские знания',
  'Academics & growth': 'Обучение и развитие',
  'Community & media': 'Сообщество и медиа',
  'Your workspace': 'Ваше рабочее пространство',
  'Find a page or tool…': 'Найти страницу или инструмент…',
  'Stay Updated': 'Будьте в курсе',
  'Subscribe to receive notifications about announcements, events, and prayer time changes.':
    'Подпишитесь, чтобы получать уведомления об объявлениях, событиях и изменении времени намаза.',
  Subscribe: 'Подписаться', 'Prayer time changes': 'Изменения времени намаза',
  'Your email address': 'Ваш адрес электронной почты', 'We respect your privacy.': 'Мы уважаем вашу приватность.',
  Unsubscribe: 'Отписаться', 'at any time.': 'в любое время.',
  'A place of worship, learning and community': 'Место поклонения, знаний и общения',
  'Visit the mosque page': 'Открыть страницу мечети', 'View mosque details': 'Подробнее о мечети',
  'Academic Excellence': 'Академическое совершенство',
  'Balance University Success': 'Совмещайте успех в университете', 'with Spiritual Growth': 'с духовным ростом',
  'Peer-led tutorials, structured Islamiyya classes, practice tests, an e-library, and competition results.':
    'Занятия со сверстниками, структурированные уроки Исламийи, тренировочные тесты, электронная библиотека и результаты конкурсов.',
  'Explore Academics': 'Перейти к обучению',
  'Business & Services': 'Бизнес и услуги',
  'Everything NAMETS Offers,': 'Всё, что предлагает NAMETS,', 'In One Place': 'в одном месте',
  'Browse our shop, claim free items, book events, purchase forms, support our mission, and track your orders.':
    'Смотрите магазин, получайте бесплатные товары, бронируйте события, покупайте формы, поддерживайте нашу миссию и отслеживайте заказы.',
  'Visit Business Hub': 'Открыть бизнес-хаб',
  'NAMETS E-Library': 'Электронная библиотека NAMETS',
  'Books, References': 'Книги, справочники', '& Digital Resources': 'и цифровые ресурсы',
  'Browse our growing collection of academic books, Islamic references, and study materials. Download instantly — free and open to all.':
    'Изучайте нашу растущую коллекцию учебных книг, исламских справочников и материалов. Скачивайте сразу — бесплатно и открыто для всех.',
  'Enter Library': 'Войти в библиотеку',
  'Verse of the Day': 'Аят дня', 'Guided by the Quran': 'Водимый Кораном',
  'Read in the Islam Center →': 'Читать в Исламском центре →',
  'Explore NAMETS': 'Обзор NAMETS', 'Recent Moments': 'Недавние моменты',
  'View Full Gallery →': 'Смотреть всю галерею →', 'Upcoming Events': 'Ближайшие события',
  'View All Events →': 'Все события →', 'View All Announcements →': 'Все объявления →',
  'Support Our Causes': 'Поддержите наши проекты', 'View All Donations →': 'Все пожертвования →',
  'Our Patrons': 'Наши попечители', 'View All Patrons': 'Все попечители',
  'Get involved': 'Принять участие', 'Ways to belong and serve': 'Как стать частью и служить',
  'Become a member': 'Стать членом', 'Volunteer with us': 'Стать волонтёром',
  'Ask a question': 'Задать вопрос', 'Partner with NAMETS': 'Стать партнёром NAMETS',
  'Join a community of students growing in faith, knowledge and service at ABU Zaria.':
    'Присоединяйтесь к сообществу студентов, растущих в вере, знаниях и служении в ABU Зария.',
  'Lend a hand at events, media, welfare and the Islam Center. Every skill matters.':
    'Помогайте на событиях, в медиа, социальной работе и Исламском центре. Важен каждый навык.',
  'Puzzles about faith, study or life? Send them to our executives and scholars.':
    'Вопросы о вере, учёбе или жизни? Отправьте их нашим руководителям и учёным.',
  'Advertise, sponsor a programme, or offer a service to the NAMETS community.':
    'Рекламируйте, спонсируйте программу или предлагайте услугу сообществу NAMETS.',
  'Open the Islam Center': 'Открыть Исламский центр', 'Explore Miracles': 'Исследовать чудеса',
  'Ask a question →': 'Задать вопрос →', 'Volunteer →': 'Стать волонтёром →',
  'Join NAMETS →': 'Вступить в NAMETS →', 'Partner with us →': 'Стать партнёром →',
  'Read More': 'Читать далее', Details: 'Подробнее', 'Learn More': 'Узнать больше',
}

const ES: Dict = {
  Home: 'Inicio', About: 'Acerca de', Announcements: 'Anuncios', Events: 'Eventos',
  Academics: 'Académico', 'Islam Center': 'Centro Islámico', 'Lost & Found': 'Objetos perdidos',
  Business: 'Negocios', Gallery: 'Galería', Mosque: 'Mezquita', 'Prayer Times': 'Horarios de oración',
  Contact: 'Contacto', Developers: 'Desarrolladores', 'Student Guide': 'Guía del estudiante',
  'About NAMETS': 'Sobre NAMETS', Executives: 'Directiva', Patrons: 'Patrocinadores',
  Tutorials: 'Tutorías', Islamiyya: 'Islamiyya', 'CBT Test': 'Prueba CBT',
  'Competition Results': 'Resultados de concursos', 'More Resources': 'Más recursos', Library: 'Biblioteca',
  'Islam Hub': 'Hub Islámico', Hadith: 'Hadiz', 'Duas & Dhikr': 'Duas y Dhikr',
  'Study Hub': 'Centro de estudio', 'Learning Paths': 'Rutas de aprendizaje', Miracles: 'Milagros',
  'Miracles of the Quran': 'Milagros del Corán', 'Sirah & History': 'Sira e Historia',
  'The Prophets': 'Los Profetas', 'Sources & Credits': 'Fuentes y créditos',
  'Join NAMETS': 'Unirse a NAMETS', 'Sign in': 'Iniciar sesión', 'Sign In': 'Iniciar sesión', 'Sign out': 'Cerrar sesión',
  Dashboard: 'Panel', 'My Dashboard': 'Mi panel', Profile: 'Perfil', Settings: 'Ajustes',
  'Create account': 'Crear cuenta', Register: 'Registrarse', 'Complete Profile': 'Completar perfil',
  'Assalamu Alaikum': 'Assalamu Alaikum',
  'Sign in for your dashboard, results & reminders': 'Inicia sesión para tu panel, resultados y recordatorios',
  Explore: 'Explorar', Students: 'Estudiantes', Account: 'Cuenta',
  'The university-based Islamic student association fostering community, knowledge, and faith in Ahmadu Bello University, Zaria.':
    'La asociación estudiantil islámica universitaria que fomenta la comunidad, el conocimiento y la fe en la Universidad Ahmadu Bello, Zaria.',
  'All rights reserved.': 'Todos los derechos reservados.',
  'Technology for Creative Islamic Life': 'Tecnología para una vida islámica creativa',
  'Learning, worship, business and community — every part of the association, one click away.':
    'Aprendizaje, culto, negocios y comunidad: cada parte de la asociación a un clic.',
  'Worship & Islamic learning': 'Culto y aprendizaje islámico',
  'Academics & growth': 'Académico y crecimiento',
  'Community & media': 'Comunidad y medios',
  'Your workspace': 'Tu espacio de trabajo',
  'Find a page or tool…': 'Buscar una página o herramienta…',
  'Stay Updated': 'Mantente informado',
  'Subscribe to receive notifications about announcements, events, and prayer time changes.':
    'Suscríbete para recibir avisos sobre anuncios, eventos y cambios en los horarios de oración.',
  Subscribe: 'Suscribirse', 'Prayer time changes': 'Cambios en horarios de oración',
  'Your email address': 'Tu correo electrónico', 'We respect your privacy.': 'Respetamos tu privacidad.',
  Unsubscribe: 'Cancelar suscripción', 'at any time.': 'en cualquier momento.',
  'A place of worship, learning and community': 'Un lugar de culto, aprendizaje y comunidad',
  'Visit the mosque page': 'Visitar la página de la mezquita', 'View mosque details': 'Ver detalles de la mezquita',
  'Academic Excellence': 'Excelencia académica',
  'Balance University Success': 'Equilibra el éxito universitario', 'with Spiritual Growth': 'con el crecimiento espiritual',
  'Peer-led tutorials, structured Islamiyya classes, practice tests, an e-library, and competition results.':
    'Tutorías entre pares, clases estructuradas de Islamiyya, pruebas de práctica, biblioteca digital y resultados de concursos.',
  'Explore Academics': 'Explorar lo académico',
  'Business & Services': 'Negocios y servicios',
  'Everything NAMETS Offers,': 'Todo lo que ofrece NAMETS,', 'In One Place': 'en un solo lugar',
  'Browse our shop, claim free items, book events, purchase forms, support our mission, and track your orders.':
    'Explora nuestra tienda, reclama artículos gratis, reserva eventos, compra formularios, apoya nuestra misión y sigue tus pedidos.',
  'Visit Business Hub': 'Visitar el Hub de negocios',
  'NAMETS E-Library': 'Biblioteca digital NAMETS',
  'Books, References': 'Libros, referencias', '& Digital Resources': 'y recursos digitales',
  'Browse our growing collection of academic books, Islamic references, and study materials. Download instantly — free and open to all.':
    'Explora nuestra creciente colección de libros académicos, referencias islámicas y materiales de estudio. Descarga al instante: gratis y abierto a todos.',
  'Enter Library': 'Entrar a la biblioteca',
  'Verse of the Day': 'Versículo del día', 'Guided by the Quran': 'Guiados por el Corán',
  'Read in the Islam Center →': 'Leer en el Centro Islámico →',
  'Explore NAMETS': 'Explorar NAMETS', 'Recent Moments': 'Momentos recientes',
  'View Full Gallery →': 'Ver galería completa →', 'Upcoming Events': 'Próximos eventos',
  'View All Events →': 'Ver todos los eventos →', 'View All Announcements →': 'Ver todos los anuncios →',
  'Support Our Causes': 'Apoya nuestras causas', 'View All Donations →': 'Ver todas las donaciones →',
  'Our Patrons': 'Nuestros patrocinadores', 'View All Patrons': 'Ver todos los patrocinadores',
  'Get involved': 'Participa', 'Ways to belong and serve': 'Formas de pertenecer y servir',
  'Become a member': 'Hazte miembro', 'Volunteer with us': 'Sé voluntario con nosotros',
  'Ask a question': 'Hacer una pregunta', 'Partner with NAMETS': 'Colabora con NAMETS',
  'Join a community of students growing in faith, knowledge and service at ABU Zaria.':
    'Únete a una comunidad de estudiantes que crecen en fe, conocimiento y servicio en ABU Zaria.',
  'Lend a hand at events, media, welfare and the Islam Center. Every skill matters.':
    'Ayuda en eventos, medios, bienestar y el Centro Islámico. Cada habilidad cuenta.',
  'Puzzles about faith, study or life? Send them to our executives and scholars.':
    '¿Preguntas sobre fe, estudio o vida? Envíalas a nuestros directivos y académicos.',
  'Advertise, sponsor a programme, or offer a service to the NAMETS community.':
    'Anuncia, patrocina un programa u ofrece un servicio a la comunidad NAMETS.',
  'Open the Islam Center': 'Abrir el Centro Islámico', 'Explore Miracles': 'Explorar milagros',
  'Ask a question →': 'Hacer una pregunta →', 'Volunteer →': 'Ser voluntario →',
  'Join NAMETS →': 'Unirse a NAMETS →', 'Partner with us →': 'Colaborar con nosotros →',
  'Read More': 'Leer más', Details: 'Detalles', 'Learn More': 'Saber más',
}

const ZH: Dict = {
  Home: '首页', About: '关于', Announcements: '公告', Events: '活动',
  Academics: '学业', 'Islam Center': '伊斯兰中心', 'Lost & Found': '失物招领',
  Business: '商务', Gallery: '图库', Mosque: '清真寺', 'Prayer Times': '礼拜时间',
  Contact: '联系我们', Developers: '开发者', 'Student Guide': '学生指南',
  'About NAMETS': '关于 NAMETS', Executives: '执行委员会', Patrons: '赞助人',
  Tutorials: '辅导课程', Islamiyya: '伊斯兰基础教育', 'CBT Test': 'CBT 测试',
  'Competition Results': '竞赛结果', 'More Resources': '更多资源', Library: '图书馆',
  'Islam Hub': '伊斯兰主页', Hadith: '圣训', 'Duas & Dhikr': '祈祷与记主',
  'Study Hub': '学习中心', 'Learning Paths': '学习路径', Miracles: '奇迹',
  'Miracles of the Quran': '古兰经的奇迹', 'Sirah & History': '先知生平与历史',
  'The Prophets': '众先知', 'Sources & Credits': '来源与致谢',
  'Join NAMETS': '加入 NAMETS', 'Sign in': '登录', 'Sign In': '登录', 'Sign out': '退出登录',
  Dashboard: '仪表板', 'My Dashboard': '我的仪表板', Profile: '个人资料', Settings: '设置',
  'Create account': '创建账户', Register: '注册', 'Complete Profile': '完善资料',
  'Assalamu Alaikum': '愿平安与你同在',
  'Sign in for your dashboard, results & reminders': '登录以查看仪表板、成绩和提醒',
  Explore: '探索', Students: '学生', Account: '账户',
  'The university-based Islamic student association fostering community, knowledge, and faith in Ahmadu Bello University, Zaria.':
    '这是一个大学伊斯兰学生协会，致力于在扎里亚艾哈迈杜·贝洛大学促进社群、知识与信仰。',
  'All rights reserved.': '版权所有。',
  'Technology for Creative Islamic Life': '以科技服务富有创造力的伊斯兰生活',
  'Learning, worship, business and community — every part of the association, one click away.':
    '学习、礼拜、商务与社群——协会的每个部分，一键直达。',
  'Worship & Islamic learning': '礼拜与伊斯兰学习',
  'Academics & growth': '学业与成长',
  'Community & media': '社群与媒体',
  'Your workspace': '你的工作区',
  'Find a page or tool…': '查找页面或工具…',
  'Stay Updated': '保持关注',
  'Subscribe to receive notifications about announcements, events, and prayer time changes.':
    '订阅以接收公告、活动和礼拜时间变更通知。',
  Subscribe: '订阅', 'Prayer time changes': '礼拜时间变更',
  'Your email address': '你的电子邮箱', 'We respect your privacy.': '我们尊重你的隐私。',
  Unsubscribe: '取消订阅', 'at any time.': '随时。',
  'A place of worship, learning and community': '一个礼拜、学习与社群之所',
  'Visit the mosque page': '访问清真寺页面', 'View mosque details': '查看清真寺详情',
  'Academic Excellence': '卓越学业',
  'Balance University Success': '兼顾大学学业成功', 'with Spiritual Growth': '与精神成长',
  'Peer-led tutorials, structured Islamiyya classes, practice tests, an e-library, and competition results.':
    '同伴辅导、系统化的伊斯兰基础课程、练习测试、电子图书馆和竞赛成绩。',
  'Explore Academics': '探索学业',
  'Business & Services': '商务与服务',
  'Everything NAMETS Offers,': 'NAMETS 提供的一切，', 'In One Place': '尽在一处',
  'Browse our shop, claim free items, book events, purchase forms, support our mission, and track your orders.':
    '浏览商店、领取免费物品、预订活动、购买表格、支持我们的使命并跟踪订单。',
  'Visit Business Hub': '访问商务中心',
  'NAMETS E-Library': 'NAMETS 电子图书馆',
  'Books, References': '书籍、参考资料', '& Digital Resources': '与数字资源',
  'Browse our growing collection of academic books, Islamic references, and study materials. Download instantly — free and open to all.':
    '浏览我们不断增加的学术书籍、伊斯兰参考资料和学习资料。即刻下载——免费向所有人开放。',
  'Enter Library': '进入图书馆',
  'Verse of the Day': '每日经文', 'Guided by the Quran': '以古兰经为指引',
  'Read in the Islam Center →': '在伊斯兰中心阅读 →',
  'Explore NAMETS': '探索 NAMETS', 'Recent Moments': '近期瞬间',
  'View Full Gallery →': '查看完整图库 →', 'Upcoming Events': '即将举行的活动',
  'View All Events →': '查看所有活动 →', 'View All Announcements →': '查看所有公告 →',
  'Support Our Causes': '支持我们的事业', 'View All Donations →': '查看所有捐赠 →',
  'Our Patrons': '我们的赞助人', 'View All Patrons': '查看所有赞助人',
  'Get involved': '参与其中', 'Ways to belong and serve': '归属与服务的方式',
  'Become a member': '成为会员', 'Volunteer with us': '加入志愿者',
  'Ask a question': '提出问题', 'Partner with NAMETS': '与 NAMETS 合作',
  'Join a community of students growing in faith, knowledge and service at ABU Zaria.':
    '加入一个在信仰、知识和服务中成长的 ABU 扎里亚学生社群。',
  'Lend a hand at events, media, welfare and the Islam Center. Every skill matters.':
    '在活动、媒体、福利和伊斯兰中心伸出援手。每项技能都很重要。',
  'Puzzles about faith, study or life? Send them to our executives and scholars.':
    '对信仰、学习或生活有疑问？发送给我们的委员和学者。',
  'Advertise, sponsor a programme, or offer a service to the NAMETS community.':
    '在 NAMETS 社群刊登广告、赞助项目或提供服务。',
  'Open the Islam Center': '打开伊斯兰中心', 'Explore Miracles': '探索奇迹',
  'Ask a question →': '提出问题 →', 'Volunteer →': '成为志愿者 →',
  'Join NAMETS →': '加入 NAMETS →', 'Partner with us →': '与我们合作 →',
  'Read More': '阅读更多', Details: '详情', 'Learn More': '了解更多',
}

/* Additional languages cover navigation, account and primary calls to action.
   Untranslated strings gracefully fall back to English. */
const SW: Dict = {
  Home: 'Nyumbani', About: 'Kuhusu', Announcements: 'Matangazo', Events: 'Matukio',
  Academics: 'Masomo', 'Islam Center': 'Kituo cha Kiislamu', 'Lost & Found': 'Vitu Vilivyopotea',
  Business: 'Biashara', Gallery: 'Picha', Mosque: 'Msikiti', 'Prayer Times': 'Nyakati za Swala',
  Contact: 'Wasiliana', 'Join NAMETS': 'Jiunge na NAMETS', 'Sign in': 'Ingia', 'Sign out': 'Toka',
  Dashboard: 'Dashibodi', Profile: 'Wasifu', Settings: 'Mipangilio', Explore: 'Gundua',
  Students: 'Wanafunzi', Account: 'Akaunti', 'Stay Updated': 'Endelea kupata taarifa',
  Subscribe: 'Jiandikishe', 'Get involved': 'Shiriki', Miracles: 'Miujiza',
  'Worship & Islamic learning': 'Ibada na elimu ya Kiislamu', 'Academics & growth': 'Masomo na ukuaji',
  'Community & media': 'Jamii na vyombo vya habari', 'Your workspace': 'Eneo lako la kazi',
  'Read More': 'Soma zaidi', Details: 'Maelezo', 'Learn More': 'Jifunze zaidi',
}
const PT: Dict = {
  Home: 'Início', About: 'Sobre', Announcements: 'Anúncios', Events: 'Eventos',
  Academics: 'Académico', 'Islam Center': 'Centro Islâmico', 'Lost & Found': 'Perdidos e achados',
  Business: 'Negócios', Gallery: 'Galeria', Mosque: 'Mesquita', 'Prayer Times': 'Horários de oração',
  Contact: 'Contacto', 'Join NAMETS': 'Juntar-se à NAMETS', 'Sign in': 'Entrar', 'Sign out': 'Sair',
  Dashboard: 'Painel', Profile: 'Perfil', Settings: 'Configurações', Explore: 'Explorar',
  Students: 'Estudantes', Account: 'Conta', 'Stay Updated': 'Fique atualizado',
  Subscribe: 'Subscrever', 'Get involved': 'Participe', Miracles: 'Milagres',
  'Worship & Islamic learning': 'Culto e aprendizagem islâmica', 'Academics & growth': 'Académico e crescimento',
  'Community & media': 'Comunidade e mídia', 'Your workspace': 'A sua área de trabalho',
  'Read More': 'Ler mais', Details: 'Detalhes', 'Learn More': 'Saber mais',
}
const TR: Dict = {
  Home: 'Ana Sayfa', About: 'Hakkında', Announcements: 'Duyurular', Events: 'Etkinlikler',
  Academics: 'Akademik', 'Islam Center': 'İslam Merkezi', 'Lost & Found': 'Kayıp Eşya',
  Business: 'İşletme', Gallery: 'Galeri', Mosque: 'Cami', 'Prayer Times': 'Namaz Vakitleri',
  Contact: 'İletişim', 'Join NAMETS': 'NAMETS’e Katıl', 'Sign in': 'Giriş yap', 'Sign out': 'Çıkış yap',
  Dashboard: 'Panel', Profile: 'Profil', Settings: 'Ayarlar', Explore: 'Keşfet',
  Students: 'Öğrenciler', Account: 'Hesap', 'Stay Updated': 'Güncel Kalın',
  Subscribe: 'Abone ol', 'Get involved': 'Katılın', Miracles: 'Mucizeler',
  'Worship & Islamic learning': 'İbadet ve İslami öğrenim', 'Academics & growth': 'Akademik ve gelişim',
  'Community & media': 'Topluluk ve medya', 'Your workspace': 'Çalışma alanınız',
  'Read More': 'Devamını oku', Details: 'Ayrıntılar', 'Learn More': 'Daha fazla',
}
const UR: Dict = {
  Home: 'ہوم', About: 'ہمارے بارے میں', Announcements: 'اعلانات', Events: 'تقریبات',
  Academics: 'تعلیمی', 'Islam Center': 'اسلامی مرکز', 'Lost & Found': 'گمشدہ اشیاء',
  Business: 'کاروبار', Gallery: 'گیلری', Mosque: 'مسجد', 'Prayer Times': 'نماز کے اوقات',
  Contact: 'رابطہ', 'Join NAMETS': 'NAMETS میں شامل ہوں', 'Sign in': 'لاگ ان', 'Sign out': 'لاگ آؤٹ',
  Dashboard: 'ڈیش بورڈ', Profile: 'پروفائل', Settings: 'ترتیبات', Explore: 'دریافت کریں',
  Students: 'طلبہ', Account: 'اکاؤنٹ', 'Stay Updated': 'باخبر رہیں',
  Subscribe: 'سبسکرائب کریں', 'Get involved': 'شامل ہوں', Miracles: 'معجزات',
  'Worship & Islamic learning': 'عبادت اور اسلامی تعلیم', 'Academics & growth': 'تعلیم اور ترقی',
  'Community & media': 'کمیونٹی اور میڈیا', 'Your workspace': 'آپ کا ورک اسپیس',
  'Read More': 'مزید پڑھیں', Details: 'تفصیلات', 'Learn More': 'مزید جانیں',
}
const ID: Dict = {
  Home: 'Beranda', About: 'Tentang', Announcements: 'Pengumuman', Events: 'Acara',
  Academics: 'Akademik', 'Islam Center': 'Pusat Islam', 'Lost & Found': 'Barang Hilang',
  Business: 'Bisnis', Gallery: 'Galeri', Mosque: 'Masjid', 'Prayer Times': 'Waktu Shalat',
  Contact: 'Kontak', 'Join NAMETS': 'Gabung NAMETS', 'Sign in': 'Masuk', 'Sign out': 'Keluar',
  Dashboard: 'Dasbor', Profile: 'Profil', Settings: 'Pengaturan', Explore: 'Jelajahi',
  Students: 'Mahasiswa', Account: 'Akun', 'Stay Updated': 'Tetap Terbaru',
  Subscribe: 'Berlangganan', 'Get involved': 'Ikut Terlibat', Miracles: 'Mukjizat',
  'Worship & Islamic learning': 'Ibadah dan pembelajaran Islam', 'Academics & growth': 'Akademik dan pengembangan',
  'Community & media': 'Komunitas dan media', 'Your workspace': 'Ruang kerja Anda',
  'Read More': 'Baca Selengkapnya', Details: 'Detail', 'Learn More': 'Pelajari Lebih Lanjut',
}
const MS: Dict = {
  Home: 'Utama', About: 'Tentang', Announcements: 'Pengumuman', Events: 'Acara',
  Academics: 'Akademik', 'Islam Center': 'Pusat Islam', 'Lost & Found': 'Barang Hilang',
  Business: 'Perniagaan', Gallery: 'Galeri', Mosque: 'Masjid', 'Prayer Times': 'Waktu Solat',
  Contact: 'Hubungi', 'Join NAMETS': 'Sertai NAMETS', 'Sign in': 'Log masuk', 'Sign out': 'Log keluar',
  Dashboard: 'Papan Pemuka', Profile: 'Profil', Settings: 'Tetapan', Explore: 'Terokai',
  Students: 'Pelajar', Account: 'Akaun', 'Stay Updated': 'Kekal Dikemas Kini',
  Subscribe: 'Langgan', 'Get involved': 'Sertai', Miracles: 'Mukjizat',
  'Worship & Islamic learning': 'Ibadah dan pembelajaran Islam', 'Academics & growth': 'Akademik dan perkembangan',
  'Community & media': 'Komuniti dan media', 'Your workspace': 'Ruang kerja anda',
  'Read More': 'Baca Lagi', Details: 'Butiran', 'Learn More': 'Ketahui Lebih Lanjut',
}
const BN: Dict = {
  Home: 'হোম', About: 'আমাদের সম্পর্কে', Announcements: 'ঘোষণা', Events: 'ইভেন্ট',
  Academics: 'একাডেমিক', 'Islam Center': 'ইসলামিক সেন্টার', 'Lost & Found': 'হারানো জিনিস',
  Business: 'ব্যবসা', Gallery: 'গ্যালারি', Mosque: 'মসজিদ', 'Prayer Times': 'নামাজের সময়',
  Contact: 'যোগাযোগ', 'Join NAMETS': 'NAMETS-এ যোগ দিন', 'Sign in': 'সাইন ইন', 'Sign out': 'সাইন আউট',
  Dashboard: 'ড্যাশবোর্ড', Profile: 'প্রোফাইল', Settings: 'সেটিংস', Explore: 'অন্বেষণ',
  Students: 'শিক্ষার্থী', Account: 'অ্যাকাউন্ট', 'Stay Updated': 'হালনাগাদ থাকুন',
  Subscribe: 'সাবস্ক্রাইব', 'Get involved': 'শামিল হোন', Miracles: "মু‘জিযা",
  'Worship & Islamic learning': 'ইবাদত ও ইসলামিক শিক্ষা', 'Academics & growth': 'একাডেমিক ও উন্নয়ন',
  'Community & media': 'কমিউনিটি ও মিডিয়া', 'Your workspace': 'আপনার কর্মক্ষেত্র',
  'Read More': 'আরও পড়ুন', Details: 'বিস্তারিত', 'Learn More': 'আরও জানুন',
}
const HI: Dict = {
  Home: 'होम', About: 'हमारे बारे में', Announcements: 'घोषणाएँ', Events: 'कार्यक्रम',
  Academics: 'शैक्षणिक', 'Islam Center': 'इस्लामिक केंद्र', 'Lost & Found': 'खोया-पाया',
  Business: 'व्यवसाय', Gallery: 'गैलरी', Mosque: 'मस्जिद', 'Prayer Times': 'नमाज़ का समय',
  Contact: 'संपर्क', 'Join NAMETS': 'NAMETS से जुड़ें', 'Sign in': 'साइन इन', 'Sign out': 'साइन आउट',
  Dashboard: 'डैशबोर्ड', Profile: 'प्रोफ़ाइल', Settings: 'सेटिंग्स', Explore: 'अन्वेषण',
  Students: 'छात्र', Account: 'खाता', 'Stay Updated': 'अपडेट रहें',
  Subscribe: 'सदस्यता लें', 'Get involved': 'शामिल हों', Miracles: 'चमत्कार',
  'Worship & Islamic learning': 'इबादत और इस्लामी शिक्षा', 'Academics & growth': 'शैक्षणिक और विकास',
  'Community & media': 'समुदाय और मीडिया', 'Your workspace': 'आपका कार्यक्षेत्र',
  'Read More': 'और पढ़ें', Details: 'विवरण', 'Learn More': 'और जानें',
}

const DICTS: Partial<Record<LangCode, Dict>> = {
  ha: HA, fr: FR, ar: AR, ig: IG, yo: YO, de: DE, ru: RU, es: ES, zh: ZH,
  sw: SW, pt: PT, tr: TR, ur: UR, id: ID, ms: MS, bn: BN, hi: HI,
}

function initialLanguage(): LangCode {
  try {
    const saved = localStorage.getItem(STORAGE_KEY) as LangCode | null
    if (saved && LANGUAGES.some((l) => l.code === saved)) return saved
  } catch { /* noop */ }
  const nav = (typeof navigator !== 'undefined' ? navigator.language : 'en').toLowerCase()
  const match = LANGUAGES.find((l) => nav === l.code || nav.startsWith(l.code + '-'))
  return match?.code ?? 'en'
}

interface I18nValue {
  lang: LangCode
  option: LanguageOption
  setLang: (code: LangCode) => void
  t: (text: string) => string
}

const I18nContext = createContext<I18nValue | null>(null)

/* --------------------------------------------------------------------------
 * Complete daily-cached server translations
 * --------------------------------------------------------------------------
 * Every UI string in the SPA is extracted into core/data/ui_catalog.json.
 * The backend generates a full dictionary per language once per day with
 * Gemini and serves it at /api/v1/i18n/<lang>. The browser caches the bundle
 * in localStorage for 24h (one request per day), hot-swaps refreshed bundles
 * and falls back to the built-in hand-written strings if anything is offline.
 * -------------------------------------------------------------------------- */
const SERVER_CACHE_PREFIX = 'namets.i18n.'
const SERVER_CACHE_VERSION = 1
const SERVER_CACHE_MAX_AGE_MS = 24 * 60 * 60 * 1000
const POLL_INTERVAL_MS = 8000
const POLL_MAX_ATTEMPTS = 100

interface CachedBundle {
  v: number
  hash: string
  generatedAt: string | null
  fetchedAt: number
  strings: Dict
}

function sanitizeStrings(value: unknown): Dict {
  const out: Dict = {}
  if (!value || typeof value !== 'object' || Array.isArray(value)) return out
  for (const [key, raw] of Object.entries(value as Record<string, unknown>)) {
    if (typeof key === 'string' && key && typeof raw === 'string' && raw) out[key] = raw
  }
  return out
}

function readCachedBundle(lang: LangCode): CachedBundle | null {
  if (lang === 'en') return null
  try {
    const raw = localStorage.getItem(SERVER_CACHE_PREFIX + lang)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<CachedBundle>
    if (!parsed || parsed.v !== SERVER_CACHE_VERSION) return null
    const strings = sanitizeStrings(parsed.strings)
    if (!Object.keys(strings).length) return null
    return {
      v: SERVER_CACHE_VERSION,
      hash: typeof parsed.hash === 'string' ? parsed.hash : '',
      generatedAt: typeof parsed.generatedAt === 'string' ? parsed.generatedAt : null,
      fetchedAt: typeof parsed.fetchedAt === 'number' ? parsed.fetchedAt : 0,
      strings,
    }
  } catch {
    return null
  }
}

function writeCachedBundle(lang: LangCode, bundle: CachedBundle): void {
  if (lang === 'en') return
  try {
    localStorage.setItem(SERVER_CACHE_PREFIX + lang, JSON.stringify(bundle))
  } catch {
    /* storage full or disabled — memory dictionary still works */
  }
}

function buildLookup(lang: LangCode, serverDict: Dict): Dict {
  if (lang === 'en') return {}
  const builtIn = DICTS[lang]
  if (!builtIn) return serverDict
  if (!serverDict || !Object.keys(serverDict).length) return builtIn
  return { ...builtIn, ...serverDict }
}

/* --------------------------------------------------------------------------
 * Global DOM translation for pages that do not call t() manually.
 * Only exact catalogue strings are translated, so user/database content is
 * never altered. Originals are retained so switching languages is reversible.
 * -------------------------------------------------------------------------- */
const SKIP_SELECTOR = 'script,style,noscript,textarea,code,pre,[contenteditable="true"],[data-i18n-skip],.notranslate'
const TEXT_ATTRIBUTES = ['placeholder', 'title', 'aria-label', 'alt'] as const
const originalText = new WeakMap<Text, string>()
const lastText = new WeakMap<Text, string>()
const originalAttr = new WeakMap<Element, Map<string, string>>()
const lastAttr = new WeakMap<Element, Map<string, string>>()

function normalizeSource(text: string): string {
  return text.replace(/\s+/g, ' ').trim()
}

function isSkippedNode(node: Node): boolean {
  const el = node.nodeType === 1 ? node as Element : node.parentElement
  if (!el) return true
  try {
    return !!el.closest(SKIP_SELECTOR)
  } catch {
    return false
  }
}

function lookupTranslation(dict: Dict, source: string): string | undefined {
  if (!source) return undefined
  if (Object.prototype.hasOwnProperty.call(dict, source)) return dict[source]
  const normalized = normalizeSource(source)
  if (normalized !== source && Object.prototype.hasOwnProperty.call(dict, normalized)) {
    return dict[normalized]
  }
  return undefined
}

function translateTextNode(node: Text, dict: Dict): void {
  if (isSkippedNode(node)) return
  const current = node.nodeValue || ''
  if (!current) return
  let original = originalText.get(node)
  const last = lastText.get(node)
  if (original === undefined) {
    original = current
    originalText.set(node, original)
  } else if (last !== undefined && current !== last && current !== original) {
    // The app re-rendered this node with fresh source text.
    original = current
    originalText.set(node, original)
  }
  const trimmed = original.trim()
  if (!trimmed) {
    lastText.set(node, current)
    return
  }
  const hit = lookupTranslation(dict, trimmed)
  let output = original
  if (hit !== undefined) {
    const leading = original.match(/^\s*/)?.[0] ?? ''
    const trailing = original.match(/\s*$/)?.[0] ?? ''
    output = leading + hit + trailing
  }
  if (current !== output) node.nodeValue = output
  lastText.set(node, output)
}

function translateElementAttrs(el: Element, dict: Dict): void {
  if (isSkippedNode(el)) return
  let origMap = originalAttr.get(el)
  let lastMap = lastAttr.get(el)
  for (const attr of TEXT_ATTRIBUTES) {
    const current = el.getAttribute(attr)
    if (current == null) continue
    if (!origMap) { origMap = new Map(); originalAttr.set(el, origMap) }
    if (!lastMap) { lastMap = new Map(); lastAttr.set(el, lastMap) }
    let original = origMap.get(attr)
    const last = lastMap.get(attr)
    if (original === undefined) {
      original = current
      origMap.set(attr, original)
    } else if (last !== undefined && current !== last && current !== original) {
      original = current
      origMap.set(attr, original)
    }
    const trimmed = original.trim()
    const hit = lookupTranslation(dict, trimmed)
    const output = hit !== undefined ? hit : original
    if (current !== output) el.setAttribute(attr, output)
    lastMap.set(attr, output)
  }
}

function translateTree(root: Node, dict: Dict): void {
  if (root.nodeType === 3) {
    translateTextNode(root as Text, dict)
    return
  }
  if (root.nodeType !== 1 && root.nodeType !== 9 && root.nodeType !== 11) return
  if (root.nodeType === 1) {
    translateElementAttrs(root as Element, dict)
    const el = root as Element
    el.querySelectorAll(TEXT_ATTRIBUTES.map((a) => `[${a}]`).join(',')).forEach((child) => {
      translateElementAttrs(child, dict)
    })
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
    let text = walker.nextNode()
    while (text) {
      translateTextNode(text as Text, dict)
      text = walker.nextNode()
    }
    return
  }
  // Document/fragment root: walk its element children.
  root.childNodes.forEach((child) => translateTree(child, dict))
}

function useDomTranslation(lang: LangCode, dict: Dict): void {
  useEffect(() => {
    const root = document.documentElement
    // Re-walk the existing tree so a language change restores/re-translates
    // everything from the retained source strings.
    if (document.body) translateTree(document.body, dict)
    const titleEl = document.querySelector('title')
    if (titleEl) translateTree(titleEl, dict)
    if (lang === 'en' && !Object.keys(dict).length) return
    let scheduled = false
    const applyMutations = (mutations: MutationRecord[]) => {
      for (const m of mutations) {
        if (m.type === 'characterData' && m.target.nodeType === 3) {
          translateTextNode(m.target as Text, dict)
        } else if (m.type === 'childList') {
          m.addedNodes.forEach((node) => translateTree(node, dict))
          if (m.target.nodeType === 3) translateTextNode(m.target as Text, dict)
        } else if (m.type === 'attributes' && m.target.nodeType === 1) {
          translateElementAttrs(m.target as Element, dict)
        }
      }
    }
    let observer: MutationObserver | null = null
    const start = () => {
      if (observer) return
      observer = new MutationObserver((mutations) => {
        // Ignore the records our own translation writes just queued.
        if (!mutations.length) return
        observer?.disconnect()
        try {
          applyMutations(mutations)
        } finally {
          observer?.observe(root, {
            subtree: true,
            childList: true,
            characterData: true,
            attributes: true,
            attributeFilter: [...TEXT_ATTRIBUTES],
          })
        }
      })
      observer.observe(root, {
        subtree: true,
        childList: true,
        characterData: true,
        attributes: true,
        attributeFilter: [...TEXT_ATTRIBUTES],
      })
    }
    if (!scheduled) {
      scheduled = true
      start()
    }
    return () => {
      observer?.disconnect()
      observer = null
    }
  }, [lang, dict])
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<LangCode>(initialLanguage)
  const [serverState, setServerState] = useState<{ lang: LangCode; dict: Dict }>(() => ({
    lang: initialLanguage(),
    dict: readCachedBundle(initialLanguage())?.strings ?? {},
  }))
  const bundleSignature = useRef<string>('')

  const setLang = useCallback((code: LangCode) => {
    setLangState(code)
    const cached = readCachedBundle(code)
    setServerState({ lang: code, dict: cached?.strings ?? {} })
    bundleSignature.current = cached ? `${code}:${cached.generatedAt}:${Object.keys(cached.strings).length}` : ''
  }, [])

  useEffect(() => {
    const opt = LANGUAGES.find((l) => l.code === lang) || LANGUAGES[0]
    try { localStorage.setItem(STORAGE_KEY, lang) } catch { /* noop */ }
    document.documentElement.lang = lang
    document.documentElement.dir = opt.rtl ? 'rtl' : 'ltr'
    document.documentElement.classList.toggle('rtl', !!opt.rtl)
  }, [lang])

  useEffect(() => {
    if (lang === 'en') {
      setServerState({ lang, dict: {} })
      return
    }
    const cached = readCachedBundle(lang)
    setServerState((prev) => (prev.lang === lang && Object.keys(prev.dict).length
      ? prev : { lang, dict: cached?.strings ?? {} }))
    const fresh = !!cached && cached.fetchedAt > 0 && (Date.now() - cached.fetchedAt) < SERVER_CACHE_MAX_AGE_MS
    if (fresh) return
    let cancelled = false
    const controller = new AbortController()
    let timer: number | undefined
    let attempts = 0
    const load = async () => {
      try {
        const res = await fetch(`/api/v1/i18n/${lang}`, {
          signal: controller.signal,
          headers: { accept: 'application/json' },
        })
        if (!res.ok) throw new Error('HTTP ' + res.status)
        const data = await res.json()
        if (cancelled) return
        const strings = sanitizeStrings(data?.strings)
        const now = Date.now()
        const refreshing = !!data?.refreshing || data?.status === 'refreshing'
        const freshNow = !refreshing && data?.status === 'ready' && data?.stale === false
        if (Object.keys(strings).length) {
          const signature = `${lang}:${data?.generated_at || ''}:${Object.keys(strings).length}`
          if (bundleSignature.current !== signature) {
            bundleSignature.current = signature
            setServerState({ lang, dict: strings })
          }
          writeCachedBundle(lang, {
            v: SERVER_CACHE_VERSION,
            hash: typeof data?.hash === 'string' ? data.hash : '',
            generatedAt: typeof data?.generated_at === 'string' ? data.generated_at : null,
            fetchedAt: freshNow ? now : 0,
            strings,
          })
        }
        if (refreshing && attempts < POLL_MAX_ATTEMPTS) {
          attempts += 1
          timer = window.setTimeout(load, POLL_INTERVAL_MS)
        }
      } catch (err) {
        if (cancelled || (err as any)?.name === 'AbortError') return
        // Offline / server error: keep cached or built-in fallback quietly.
      }
    }
    load()
    return () => {
      cancelled = true
      controller.abort()
      if (timer) window.clearTimeout(timer)
    }
  }, [lang])

  const dict = useMemo<Dict>(() => buildLookup(
    lang,
    serverState.lang === lang ? serverState.dict : {},
  ), [lang, serverState])

  useDomTranslation(lang, dict)

  const t = useCallback((text: string) => {
    if (lang === 'en') return text
    if (Object.prototype.hasOwnProperty.call(dict, text)) return dict[text]
    return text
  }, [lang, dict])

  const value = useMemo<I18nValue>(() => ({
    lang,
    option: LANGUAGES.find((l) => l.code === lang) || LANGUAGES[0],
    setLang,
    t,
  }), [lang, setLang, t])

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

export function useI18n(): I18nValue {
  const ctx = useContext(I18nContext)
  if (!ctx) {
    // Safe fallback for isolated renders/tests outside the provider.
    return { lang: 'en', option: LANGUAGES[0], setLang: () => {}, t: (s) => s }
  }
  return ctx
}
