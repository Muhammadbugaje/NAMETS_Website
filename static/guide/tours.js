/* The live guides, as data. live-guide.js explains each field.
 * `on`    pages where the guide is offered first
 * `needs` a dashboard menu link the person must have (so nobody is offered a guide they cannot follow)
 */
window.NAMETS_TOURS = [
  /* ---------------- getting started ---------------- */
  { id: 'welcome', group: 'Start here', title: 'Find your way round', sum: 'The menu, your alerts, language, dark mode and help.', words: 'tour new home navigation menu theme language', on: ['/app'], next: 'profile', steps: [
    { at: '/app/about', sel: ['.topbar-nav', '.hamburger'], title: 'The menu', say: 'Everything in NAMETS starts here. On a phone it is behind the three lines at the top.' },
    { at: '/app/about', sel: ['.topbar-nav a::Academics', '.hamburger'], title: 'Academics', say: 'Academics holds your tutorials, practice tests, exam results, the library and Islamiyya.' },
    { at: '/app/about', sel: ['.topbar-nav a::Islam Center'], optional: true, title: 'Islam Center', say: 'Islam Center has the Quran with audio, hadith, duas, prophet stories and the Study Hub lessons.' },
    { at: '/app/about', sel: ['.lang-menu button'], optional: true, title: 'Your language', say: 'Change the language of the site here.' },
    { at: '/app/about', sel: ['.topbar-actions .theme-toggle-btn'], optional: true, title: 'Light or dark', say: 'Easier on the eyes at night. The site remembers your choice.' },
    { at: '/app/about', sel: ['.topbar button::Notifications', 'a.topbar-cta'], optional: true, title: 'Your alerts', say: 'The bell tells you when results are out, a class is near, or the team answers your question.' },
    { at: '/app/about', sel: ['.guide-dock-btn'], optional: true, title: 'Help on every page', say: 'This button opens the live guides. It shows the guides for the page you are on first.' }
  ] },
  { id: 'signup', group: 'Start here', title: 'Create an account', sum: 'Sign up with your email or Google.', words: 'register join password login sign in', appOnly: true, on: ['/app/login', '/app/signup'], out: true, next: 'profile', steps: [
    { at: '/app/signup', sel: ['main button::Google', 'button::Google'], optional: true, title: 'The quick way', say: 'If you have a Google account, this is the fastest: one tap and no new password.' },
    { at: '/app/signup', sel: ['input[type=email]'], do: 'type', text: 'amina@example.com', title: 'Your email', say: 'Or use your email. Choose one you can open, because we send a confirmation link to it.', missing: 'You already have an account and you are signed in.' },
    { at: '/app/signup', sel: ['input[type=password]'], do: 'type', text: '••••••••••', title: 'A password', say: 'Choose at least eight characters. Mixing letters and numbers makes it stronger.' },
    { at: '/app/signup', sel: ['form button[type=submit]'], do: 'press', title: 'Finish', say: 'Press this yourself when the form is filled in. Then open the link in your email and you are in.' }
  ] },
  { id: 'profile', group: 'Start here', title: 'Complete your profile', sum: 'So that results and applications find you by themselves.', words: 'matric number department level phone details', on: ['/app/profile', '/app/dashboard'], next: 'settings', steps: [
    { at: '/app/profile', sel: ['#pf-first_name'], title: 'Your name', say: 'Write your name the way it is on your school records. It is printed on certificates.', missing: 'Your profile opens after you sign in. Sign in, then play this guide again.' },
    { at: '/app/profile', sel: ['#pf-department'], title: 'Department', say: 'Choose your department from the list.' },
    { at: '/app/profile', sel: ['#pf-level'], title: 'Level', say: 'Then your level. You can change it each new session.' },
    { at: '/app/profile', sel: ['#pf-matric_number'], do: 'type', text: 'U22EE1001', title: 'Matric number', say: 'This is the important one. Published results are matched to you by your *matric number*.' },
    { at: '/app/profile', sel: ['#pf-phone_number'], do: 'type', text: '0801 234 5678', title: 'Phone number', say: 'Add a number the team can reach you on.' },
    { at: '/app/profile', sel: ['.profile-save-bar button'], do: 'press', title: 'Save', say: 'Press Save profile when you have checked everything.' }
  ], end: 'With your matric number saved, your results will appear on your dashboard as soon as they are published.' },
  { id: 'dashboard', group: 'Start here', title: 'Read your dashboard', sum: 'Your tests, tutorials, orders and applications in one place.', words: 'home my account overview', on: ['/app/dashboard'], next: 'settings', steps: [
    { at: '/app/dashboard', sel: ['.dash-stats'], title: 'Your numbers', say: 'Each tile opens its own part of the page: practice tests, tutorials, purchases and applications.', missing: 'Your dashboard opens after you sign in.' },
    { at: '/app/dashboard', sel: ['.qa-grid'], title: 'Quick actions', say: 'The things students do most. Applications that are open now are marked here.' },
    { at: '/app/dashboard', sel: ['#dash-cbt'], optional: true, title: 'Practice results', say: 'Every practice test you finish is kept here with your score, so you can see yourself improve.' },
    { at: '/app/dashboard', sel: ['#dash-purchases'], optional: true, title: 'Orders and claims', say: 'Your orders, tickets and free claims are here, with the code to show when you collect.' },
    { at: '/app/dashboard', sel: ['#dash-applications'], optional: true, title: 'Applications', say: 'Follow an application here: received, accepted or waiting.' }
  ] },
  { id: 'settings', group: 'Start here', title: 'Make the site yours', sum: 'Colours, text spacing, alerts and your password.', words: 'dark theme notifications password accent', on: ['/app/settings'], steps: [
    { at: '/app/settings', sel: ['.choice-row'], title: 'Look', say: 'Follow your device, or keep the site light or dark all the time.', missing: 'Settings open after you sign in.' },
    { at: '/app/settings', sel: ['.accent-row'], title: 'Colour', say: 'Pick the main colour you like.' },
    { at: '/app/settings', sel: ['button::Allow browser notifications'], optional: true, title: 'Alerts on this device', say: 'Allow these and your phone tells you about results and classes even when the site is closed.' },
    { at: '/app/settings', sel: ['#settings-current-password'], optional: true, title: 'Change your password', say: 'Type the old password once, then the new one twice.' },
    { at: '/app/settings', sel: ['.settings-save button'], do: 'press', title: 'Save', say: 'Your choices are kept after you press Save all settings.' }
  ] },

  /* ---------------- academics ---------------- */
  { id: 'cbt', group: 'Academics', title: 'Take a practice test', sum: 'Choose a course, set the length and begin.', words: 'cbt exam questions quiz mth101 phy101', on: ['/app/academics/cbt*'], next: 'results', steps: [
    { at: '/app/academics/cbt', sel: ['.ex-courses'], title: 'Your courses', say: 'Each card is a course with its own bank of past questions.' },
    { at: '/app/academics/cbt', sel: ['.ex-courses a'], do: 'tap', title: 'Open one', say: 'Tap the course you want to practise.', missing: 'No course has questions yet.' },
    { at: '/app/academics/cbt/*', from: '/app/academics/cbt', sel: ['.ex-seg'], title: 'How hard?', say: 'Mixed is closest to the real exam. Choose Easy to warm up.' },
    { at: '/app/academics/cbt/*', from: '/app/academics/cbt', sel: ['.ex-stepper'], title: 'How many questions?', say: 'Use the plus and minus. The time is worked out for you from the number of questions.' },
    { at: '/app/academics/cbt/*', from: '/app/academics/cbt', sel: ['.ex-actions .primary'], do: 'press', title: 'Begin when you are ready', say: 'The questions load here. The clock starts only when you press start on the next screen, and your score is saved at the end.' }
  ], end: 'After the test you see every question again with the right answer and the reason.' },
  { id: 'tutorial', group: 'Academics', title: 'Join a tutorial', sum: 'Find a course, register and get class reminders.', words: 'class enrol enroll tutor materials notes timetable', on: ['/app/academics', '/app/academics/tutorials', '/app/academics/courses*'], next: 'cbt', steps: [
    { at: '/app/academics/tutorials', sel: ['.card-actions a::View Course'], do: 'tap', title: 'Choose a course', say: 'These are the tutorials running this session. Open the one you need.', missing: 'No tutorial is running at the moment.' },
    { at: '/app/academics/courses/*', from: '/app/academics/tutorials', sel: ['.enroll-cta-actions button', '.enroll-cta-actions'], do: 'press', title: 'Register', say: 'Press this to register. The classes then show on your dashboard and you are reminded before each one.' },
    { at: '/app/academics/courses/*', from: '/app/academics/tutorials', sel: ['.quick-actions a::Materials'], optional: true, title: 'Notes and past questions', say: 'Everything the tutor shares is under Materials. Download it and read it offline.' },
    { at: '/app/academics/courses/*', from: '/app/academics/tutorials', sel: ['a::Evaluate tutor'], optional: true, title: 'Say how it went', say: 'After some classes, rate the tutor here. It helps the next students.' }
  ] },
  { id: 'results', group: 'Academics', title: 'Check your results', sum: 'Exam results, on the public page and on your dashboard.', words: 'score exam centre grade print', on: ['/app/academics/exams*', '/app/competition-results'], steps: [
    { at: '/app/academics/exams', sel: ['.filter-bar select'], title: 'Find your course', say: 'Choose your course to see only its exams.' },
    { at: '/app/academics/exams', sel: ['.exam-title a'], do: 'tap', optional: true, title: 'Open the exam', say: 'Open an exam to see its results when they are published.' },
    { at: '/app/dashboard', sel: ['.dash-stats'], title: 'Or let them come to you', say: 'With your matric number on your profile, your own results show on your dashboard without searching.', missing: 'Sign in and your own results appear on your dashboard.' }
  ] },
  { id: 'library', group: 'Academics', title: 'Find a book', sum: 'Search the library and download.', words: 'pdf textbook resource material', on: ['/app/academics/library*', '/app/resources'], next: 'share', steps: [
    { at: '/app/academics/library', sel: ['.lib-filters-grid input'], do: 'type', text: 'Mathematics', title: 'Search', say: 'Type a title, an author or a subject.' },
    { at: '/app/academics/library', sel: ['.lib-filters-grid select'], title: 'Or browse', say: 'Choose a category when you are not sure of the title.' },
    { at: '/app/academics/library', sel: ['.lib-filters-grid button'], title: 'Show the books', say: 'Press Search, then open a book to read about it and download it.' }
  ] },
  { id: 'share', group: 'Academics', title: 'Share your notes', sum: 'Send notes or past questions for others to use.', words: 'upload submit resource past questions', on: ['/app/resources*'], steps: [
    { at: '/app/resources/submit', sel: ['#res-title'], do: 'type', text: 'MTH101 past questions 2023 to 2025', title: 'Name it clearly', say: 'Put the course code and the year in the title, so that others can find it.' },
    { at: '/app/resources/submit', sel: ['#res-desc'], do: 'type', text: 'Ten past questions with worked answers.', title: 'Describe it', say: 'One sentence about what is inside is enough.' },
    { at: '/app/resources/submit', sel: ['#res-file'], title: 'Attach the file', say: 'Choose the file from your phone or computer.' },
    { at: '/app/resources/submit', sel: ['button::Submit Resource'], do: 'press', title: 'Send it', say: 'The academic team checks it first. After that, everyone can download it.' }
  ] },
  { id: 'islamiyya', group: 'Academics', title: 'Register for Islamiyya', sum: 'Fill in the form, pay, and follow your registration.', words: 'quran class arabic payment slip application', on: ['/app/academics/islamiyya*'], steps: [
    { at: '/app/academics/islamiyya/register', sel: ['.card-body input'], title: 'Your details', say: 'Signed in? Your name and details are filled in from your profile. Check that they are right.', missing: 'Registration is closed at the moment. It opens at the start of each session.' },
    { at: '/app/academics/islamiyya/register', sel: ['.card-body button::Register'], do: 'press', title: 'Register', say: 'Press Register and you get an *application number*. Keep it. The next page shows how to pay.' },
    { at: '/app/academics/islamiyya/status', sel: ['.card-body input'], do: 'type', text: 'ISL-2026-0042', title: 'Follow it', say: 'Come back here any time. Your email, matric number or application number is enough.' },
    { at: '/app/academics/islamiyya/status', sel: ['button::Check Status'], title: 'See where it is', say: 'This tells you if your payment is confirmed and your place is ready.' }
  ] },

  /* ---------------- islam center ---------------- */
  { id: 'quran', group: 'Islam Center', title: 'Read and listen to the Quran', sum: 'Play a surah, change the reciter, translation and text size.', words: 'audio recitation translation tafsir ayah', on: ['/app/islam/quran*', '/app/islam'], next: 'memorise', steps: [
    { at: '/app/islam/quran', sel: ['input[type=search]', '.islam-app input'], do: 'type', text: 'Kahf', live: true, title: 'Find a surah', say: 'Type its name or its number.' },
    { at: '/app/islam/quran/18', sel: ['.quran-seg button::Play surah', '.qc-collapsed-play', '.qc-play'], title: 'Listen', say: 'Play the surah from the start. The page follows the reciter, ayah by ayah.' },
    { at: '/app/islam/quran/18', sel: ['.quran-tool select', '.qc-reciter-pill', '.qc-expand'], title: 'Choose a reciter', say: 'Pick the voice you love. It is remembered for next time. On a phone, open the player first.' },
    { at: '/app/islam/quran/18', sel: ['.quran-translation-pick select', '.qc-expand'], title: 'Translation', say: 'Read the meaning in the translation that suits you. On a phone, open the player and press the settings button.' },
    { at: '/app/islam/quran/18', sel: ['.quran-fontrow', '.qc-expand'], title: 'Text size', say: 'Make the Arabic bigger or smaller. On a phone it is in the same settings.' },
    { at: '/app/islam/quran/18', sel: ['.quran-ayah-actions'], title: 'One ayah', say: 'Under each ayah you can play it, read its explanation, save it or share it.' }
  ] },
  { id: 'memorise', group: 'Islam Center', title: 'Memorise with the microphone', sum: 'Listen, repeat, recite and let the page check you.', words: 'hifz memorize recite speak', on: ['/app/islam/memorize*'], steps: [
    { at: '/app/islam/quran/112', sel: ['main button::Learn', 'button::Learn', '.qc-expand'], title: 'Start from a surah', say: 'Open a short surah, such as Al-Ikhlas, and press Learn. Choose how many verses a day and your plan is made. On a phone, Learn is in the player settings.' },
    { at: '/app/islam/memorize/112', sel: ['.mem-act-recite', '.mem-card-actions', '.islam-app main', '.islam-app'], title: 'Listen, then recite', say: 'Play an ayah until you know it. Then press Recite and say it aloud. The words you get right light up. Your voice stays on your device.' }
  ] },
  { id: 'letters', group: 'Islam Center', title: 'Learn the Arabic letters', sum: 'Hear, see and write all the letters before tajweed.', words: 'arabic alphabet alif baa taa letters sound pronunciation write trace vowels read beginner', on: ['/app/islam/letters'], next: 'tajweed', steps: [
    { at: '/app/islam/letters', sel: ['.lt-board'], title: 'Tap any letter', say: 'Each letter on the slate says its own name. A green dot marks the ones you know.' },
    { at: '/app/islam/letters', sel: ['.lt-hero .tj-btn'], title: 'One letter at a time', say: 'This opens the next letter you have not marked yet: how to say it, where your mouth makes it, its shapes and words from the Qur’an.' },
    { at: '/app/islam/letters', sel: ['.lt-pick'], title: 'Add the vowels', say: 'Choose a letter and see it with every mark.' },
    { at: '/app/islam/letters', sel: ['.lt-quiz'], title: 'Test yourself', say: 'Ten quick questions, as many times as you like. When they feel easy, open the tajweed course.' }
  ] },
  { id: 'tajweed', group: 'Islam Center', title: 'Learn tajweed from the first letter', sum: 'Short lessons, a weekly leaderboard and a certificate.', words: 'arabic alphabet letters pronunciation makharij rules xp streak leaderboard exam', on: ['/app/islam/tajweed', '/app/islam/leaderboard'], next: 'memorise', steps: [
    { at: '/app/islam/tajweed', sel: ['.tj-hero .tj-btn'], title: 'Start or continue', say: 'This always opens your next lesson. Each one takes a few minutes: listen, tap, trace and say.' },
    { at: '/app/islam/tajweed', sel: ['.tj-node.is-now > a', '.tj-node > a'], title: 'The path', say: 'Every flower is a lesson. It fills with gold as you finish, and three gold rings mean no mistakes.' },
    { at: '/app/islam/tajweed', sel: ['.tj-panel-row a'], title: 'Already know this part?', say: 'Take the section test. If you pass, everything before it opens.' },
    { at: '/app/islam/tajweed', sel: ['.tj-final'], title: 'Exam and certificate', say: 'When every unit test is passed, the exam opens. Score 80 percent and your certificate goes to be signed.' },
    { at: '/app/islam/leaderboard', sel: ['.tj-hall'], title: 'Learner of the week', say: 'All Study Hub learning earns XP. Whoever earns the most by Sunday night is named here.' }
  ] },
  { id: 'studyhub', group: 'Islam Center', title: 'Begin the Study Hub', sum: 'Find your level, read a lesson and earn a certificate.', words: 'lesson course level quiz certificate learn islam', on: ['/app/islam/studyhub', '/app/islam/learn*', '/app/islam/lesson*'], next: 'quran', steps: [
    { at: '/app/islam/studyhub', sel: ['.sh-hero-actions a'], title: 'Where should I start?', say: 'A few questions place you at the right level. New to Islam, or returning to the basics? Level 1 is for you.' },
    { at: '/app/islam/studyhub', sel: ['.sh-journey-rail', '.sh-level-actions'], title: 'The levels', say: 'The levels go from the foundations up. Finish one to be ready for the next.' },
    { at: '/app/islam/studyhub', sel: ['.sh-level-start'], title: 'Open a level', say: 'Start level shows its lessons. Each one can be read or listened to, and ends with a short quiz.' },
    { at: '/app/islam/studyhub', sel: ['.sh-level-exam'], title: 'The level exam', say: 'Score 80 percent in the exam and your certificate is prepared for you.' }
  ] },
  { id: 'prophets', group: 'Islam Center', title: 'Walk through the prophets’ world', sum: 'The tree, the 3D places and the told stories.', words: '3d tree story musa muhammad narration', on: ['/app/islam/prophets*'], steps: [
    { at: '/app/islam/prophets', sel: ['.pr-acts .is-main'], title: 'The 3D world', say: 'This opens the tree of the prophets. Tap a name and the land around you changes into that prophet’s story. Drag to look round, pinch to come closer.' },
    { at: '/app/islam/prophets', sel: ['.pr-card a::Yunus', '.pr-card a'], do: 'tap', title: 'Or read a story', say: 'Every prophet has a full story with its verses. Let us open this one.' },
    { at: '/app/islam/prophets/*', from: '/app/islam/prophets', sel: ['.pth-reader-listen'], title: 'Let it be told to you', say: 'Press Listen and put the phone down. The page moves with the voice, from one chapter to the next.' },
    { at: '/app/islam/prophets/*', from: '/app/islam/prophets', sel: ['.pth-reader-chapters'], optional: true, title: 'Jump to a chapter', say: 'Or choose any chapter here. Your place is kept for next time.' }
  ] },
  { id: 'duas', group: 'Islam Center', title: 'Find a dua', sum: 'Search by need, read it, and check its source.', words: 'supplication morning evening travel exam dhikr', on: ['/app/islam/duas*'], steps: [
    { at: '/app/islam/duas', sel: ['.duas-topics'], title: 'Choose a topic', say: 'The topics group the duas by moment of the day and by need. Each dua shows the Arabic, how to say it, the meaning and where it comes from.' },
    { at: '/app/islam/duas', sel: ['.islam-app input', 'input[type=search]'], do: 'type', text: 'travel', live: true, title: 'Or say what you need', say: 'Type a word such as travel, sleep, worry or exam.' }
  ] },

  /* ---------------- shop and community ---------------- */
  { id: 'shop', group: 'Shop and community', title: 'Buy something', sum: 'Choose an item, give your details and pay safely.', words: 'order lab coat pay paystack stationery business', on: ['/app/business', '/app/business/shop*'], next: 'orders', steps: [
    { at: '/app/business', sel: ['.biz-find input'], do: 'type', text: 'coat', title: 'Look for it', say: 'Search the shop and the bookings together.' },
    { at: '/app/business', sel: ['#featured-shop .featured-card', '.featured-grid a.featured-card'], do: 'tap', title: 'Open an item', say: 'You see the price and how many are left. Open it.', missing: 'The shop is empty right now.' },
    { at: '/app/business/*', from: '/app/business', sel: ['.order-form', '[name=buyer_name]', '[name=booker_name]'], title: 'Your details', say: 'These come from your profile. Check the phone number, because we use it when your order is ready.' },
    { at: '/app/business/*', from: '/app/business', sel: ['[name=quantity]'], optional: true, title: 'How many?', say: 'Set the number you want.' },
    { at: '/app/business/*', from: '/app/business', sel: ['.order-form-foot button'], do: 'press', title: 'Pay', say: 'Payment opens in Paystack, where you can use a card or a transfer. Press it only when you want to buy.' }
  ], end: 'After payment you get a code. Show it when you collect your item.' },
  { id: 'orders', group: 'Shop and community', title: 'Find your order or ticket', sum: 'Where your codes and receipts are kept.', words: 'qr code receipt claim collect booking', on: ['/app/business/bookings*', '/app/business/free-claims'], steps: [
    { at: '/app/dashboard', sel: ['.dash-stats a::Purchases'], do: 'tap', title: 'Purchases and claims', say: 'Open your dashboard and choose this tile.', missing: 'Sign in to see your orders.' },
    { at: '/app/dashboard', sel: ['#dash-purchases'], title: 'Your codes', say: 'Each order has its code and whether it is paid, ready or collected. Show the code when you collect.' }
  ] },
  { id: 'ask', group: 'Shop and community', title: 'Ask a question', sum: 'Send a question and get the answer on your dashboard.', words: 'help contact support team', on: ['/app/ask', '/app/questions', '/app/contact'], next: 'support', steps: [
    { at: '/app/ask', sel: ['#ask-question'], do: 'type', text: 'When does Islamiyya registration close?', title: 'Write it', say: 'Ask about Islam, your studies or NAMETS. One question at a time gets the best answer.' },
    { at: '/app/ask', sel: ['#ask-email'], title: 'Where to answer', say: 'Leave your email, or sign in and the answer comes to your dashboard.' },
    { at: '/app/ask', sel: ['button::Submit Question'], do: 'press', title: 'Send it', say: 'Press Submit when you are happy with it.' }
  ] },
  { id: 'support', group: 'Shop and community', title: 'Report a problem', sum: 'Sign-in trouble, a wrong detail or a complaint.', words: 'ict help password error complaint', on: ['/app/support', '/app/forgot-password'], steps: [
    { at: '/app/support', sel: ['.support-field select'], title: 'What kind of problem?', say: 'Choose the closest one. It goes straight to the right person.' },
    { at: '/app/support', sel: ['.support-field textarea'], do: 'type', text: 'I did not get the confirmation email.', title: 'What happened?', say: 'Say what you did and what you saw. The exact words on the screen help a lot.' },
    { at: '/app/support', sel: ['.support-form-actions button'], do: 'press', title: 'Send it', say: 'ICT Support gets it at once.' },
    { at: '/app/support', sel: ['.support-side-links a::Reset'], optional: true, title: 'Forgot your password?', say: 'You do not need to wait for us. Reset it yourself here.' }
  ] },
  { id: 'lost', group: 'Shop and community', title: 'Look for a lost item', sum: 'Search what people have lost and found.', words: 'missing phone id card found', on: ['/app/lostfound*'], steps: [
    { at: '/app/lostfound', sel: ['.lf-search-group input'], do: 'type', text: 'ID card', title: 'Search', say: 'Describe it in a word or two.' },
    { at: '/app/lostfound', sel: ['.lf-filter-tabs'], title: 'Lost or found', say: 'Did you lose something? Look under *Found*. Did you find something? Look under *Lost* for its owner.' },
    { at: '/app/lostfound', sel: ['.lf-item-card'], optional: true, title: 'Open it', say: 'Each item shows the place, the date and who to contact.' }
  ] },
  { id: 'donate', group: 'Shop and community', title: 'Give to NAMETS', sum: 'The official accounts, and how to copy them safely.', words: 'donation sadaqah bank transfer', on: ['/app/donations'], steps: [
    { at: '/app/donations', sel: ['button::Copy'], title: 'Copy the number', say: 'Use this button and you cannot mistype the account number. These are the only official accounts.', missing: 'No account is listed at the moment.' },
    { at: '/app/donations', sel: ['.section-heading', 'h1'], title: 'Check the name', say: 'Before you send, make sure your bank shows the same account name as this page. May Allah accept it from you.' }
  ] },

  /* ---------------- executives ---------------- */
  { id: 'x-start', who: 'exco', group: 'Your workspace', title: 'Know your dashboard', sum: 'Search, alerts, messages and the menu for your office.', words: 'exco home overview sidebar', on: ['/dashboard'], next: 'x-memo', steps: [
    { at: '/dashboard/', sel: ['.xh-stats-grid', '.xh-hero-main', 'h1'], title: 'What needs you', say: 'The tiles count what is waiting: alerts, messages, tasks and memos. Tap one to open it.' },
    { at: '/dashboard/', sel: ['#dashSidebar'], via: '#dashToggle', title: 'Your menu', say: 'You see only what your office may use. If something is missing, ask the person who assigns offices.' },
    { at: '/dashboard/', sel: ['#xwSearchInput', '#xwSearchOpen'], title: 'The fastest way', say: 'Type what you want to do, such as “new event”. On a computer, press the slash key to jump here.' },
    { at: '/dashboard/', sel: ['#dashBell'], title: 'Alerts', say: 'New tasks, memos to approve and registrations show here.' },
    { at: '/dashboard/', sel: ['.exco-guide-btn'], optional: true, title: 'Guides for your work', say: 'These guides are here on every page, and the ones for the page you are on come first.' }
  ] },
  { id: 'x-memo', who: 'exco', needs: '/dashboard/memos/', group: 'Your workspace', title: 'Write a memo', sum: 'Draft it, choose who sees it and send it for approval.', words: 'letter internal external approval sign', on: ['/dashboard/memos*'], next: 'x-task', steps: [
    { at: '/dashboard/memos/new/', sel: ['.xw-choice-grid'], title: 'Inside or outside?', say: 'Internal goes to members or executives. External is a letter to another organisation.' },
    { at: '/dashboard/memos/new/', sel: ['#memoSubject'], do: 'type', text: 'Approval of the 2027 orientation budget', title: 'Subject', say: 'Say what you want in one line.' },
    { at: '/dashboard/memos/new/', sel: ['#memoBody'], do: 'type', text: 'I write to request approval of the orientation budget attached to this memo.', title: 'The memo', say: 'Write plainly. Leave an empty line between paragraphs.' },
    { at: '/dashboard/memos/new/', sel: ['#memoPriority'], title: 'How soon?', say: 'Keep Urgent for what cannot wait, so that it still means something.' },
    { at: '/dashboard/memos/new/', sel: ['button::Save draft'], title: 'Not finished?', say: 'Save a draft and come back to it. Nobody else sees a draft.' },
    { at: '/dashboard/memos/new/', sel: ['button::submit for approval'], do: 'press', title: 'Send it for approval', say: 'The approver is told at once, and you see here when it is signed.' }
  ] },
  { id: 'x-task', who: 'exco', needs: '/dashboard/tasks/', group: 'Your workspace', title: 'Give out work', sum: 'Create a task, give it to someone and watch it move.', words: 'tasks assign deadline kanban', on: ['/dashboard/tasks*'], next: 'x-message', steps: [
    { at: '/dashboard/tasks/', sel: ['.xw-head-actions button::New task'], do: 'tap', title: 'New task', say: 'Open the form.', missing: 'Your office cannot create tasks. You can still see and finish the ones given to you.' },
    { at: '/dashboard/tasks/', sel: ['.xw-modal [name=title]', '[role=dialog] input[name=title]', '[role=dialog] input'], do: 'type', text: 'Book the lecture hall for Friday', optional: true, title: 'One clear thing', say: 'Write a task so that anyone can tell when it is done.' },
    { at: '/dashboard/tasks/', sel: ['[role=dialog] input[type=date]', '[role=dialog] input[type=datetime-local]'], optional: true, title: 'By when?', say: 'Add a date. The person is reminded, and late tasks turn red for both of you.' },
    { at: '/dashboard/tasks/', sel: ['[role=dialog] button[type=submit]', '[role=dialog] .xw-btn.primary'], do: 'press', optional: true, title: 'Give it', say: 'Press this yourself when the task is right. They get an alert straight away.' }
  ] },
  { id: 'x-message', who: 'exco', needs: '/dashboard/messages/', group: 'Your workspace', title: 'Message a colleague', sum: 'Start a conversation without leaving the dashboard.', words: 'chat inbox', on: ['/dashboard/messages*'], steps: [
    { at: '/dashboard/messages/', sel: ['button::New conversation'], title: 'Start here', say: 'Choose one person, or several for a group.' },
    { at: '/dashboard/messages/', sel: ['.xw-search input'], title: 'Find an old one', say: 'Search by name or by a word you remember.' },
    { at: '/dashboard/messages/', sel: ['.xw-composer-row textarea'], optional: true, title: 'Write', say: 'Write your message and send it. They are alerted at once.' }
  ] },
  { id: 'x-announce', who: 'exco', needs: '/communications/admin/announcements/', group: 'Publish', title: 'Publish an announcement', sum: 'Write it, set when it shows, and pin what matters.', words: 'news post notice homepage email', on: ['/communications/admin/announcements*'], next: 'x-event', steps: [
    { at: '/communications/admin/announcements/', sel: ['a::New Announcement'], do: 'tap', title: 'Begin', say: 'All announcements are listed here. Start a new one.' },
    { at: '/communications/admin/announcements/create/', sel: ['#id_title'], do: 'type', text: 'Weekly Ta’aleem starts this Friday', title: 'Title', say: 'Put the news in the title itself.' },
    { at: '/communications/admin/announcements/create/', sel: ['#ai_bullets'], optional: true, title: 'Short of words?', say: 'Write rough points here and press Generate Draft. Read what it writes before you use it.' },
    { at: '/communications/admin/announcements/create/', sel: ['#id_content'], title: 'The details', say: 'Say what, when, where and who it is for.' },
    { at: '/communications/admin/announcements/create/', sel: ['#id_publish_at'], title: 'Later?', say: 'Set a time and it publishes itself. Leave it empty to publish now.' },
    { at: '/communications/admin/announcements/create/', sel: ['#id_is_pinned'], title: 'Pin it', say: 'A pinned announcement stays at the top of the home page.' },
    { at: '/communications/admin/announcements/create/', sel: ['.form-container button[type=submit]', 'form button[type=submit]'], do: 'press', title: 'Publish', say: 'Read it once more, then press this yourself. Members see it immediately.' }
  ] },
  { id: 'x-event', who: 'exco', needs: '/events/admin/', group: 'Publish', title: 'Create an event', sum: 'Date, place, picture, and a spot on the home page.', words: 'programme lecture venue', on: ['/events/admin*'], next: 'x-gallery', steps: [
    { at: '/events/admin/create/', sel: ['#id_title'], do: 'type', text: 'Ramadan preparation lecture', title: 'Name the event', say: 'Short and clear.' },
    { at: '/events/admin/create/', sel: ['#id_location'], do: 'type', text: 'Engineering Mosque', title: 'Where', say: 'Give the exact place. New students do not know the short names.' },
    { at: '/events/admin/create/', sel: ['#id_start_datetime'], title: 'When', say: 'Set the start and the end. The event moves to Past by itself when it is over.' },
    { at: '/events/admin/create/', sel: ['#id_image'], title: 'Picture', say: 'A wide picture works best.' },
    { at: '/events/admin/create/', sel: ['#id_is_featured'], title: 'Feature it', say: 'Tick this to show the event on the home page.' },
    { at: '/events/admin/create/', sel: ['.form-container button[type=submit]', 'form button[type=submit]'], do: 'press', title: 'Save', say: 'Press this yourself when everything is right.' }
  ] },
  { id: 'x-gallery', who: 'exco', needs: '/gallery/admin/', group: 'Publish', title: 'Add photos', sum: 'Make an album, then put its photos in.', words: 'gallery album pictures upload', on: ['/gallery/admin*'], steps: [
    { at: '/gallery/admin/', sel: ['a::New Gallery'], do: 'tap', title: 'One album for each event', say: 'The home page shows the newest photos of every album.' },
    { at: '/gallery/admin/create/', sel: ['#id_title', 'form input[type=text]'], do: 'type', text: 'Freshers’ orientation 2027', title: 'Name the album', say: 'Use the name of the event and the year.' },
    { at: '/gallery/admin/create/', sel: ['form input[type=file]', 'form button[type=submit]'], title: 'Add the photos', say: 'Choose clear, bright photos. Ask before you publish a picture of someone.' }
  ] },
  { id: 'x-prayer', who: 'exco', needs: '/communications/admin/prayer/', group: 'Publish', title: 'Update prayer times', sum: 'The times behind the countdown on every page.', words: 'adhan iqama salah mosque', on: ['/communications/admin/prayer*'], steps: [
    { at: '/communications/admin/prayer/', sel: ['a::Add Schedule'], title: 'Add a day', say: 'Each schedule has the adhan and iqama times for a date.' },
    { at: '/communications/admin/prayer/', sel: ['a.btn-sm-gold'], optional: true, title: 'Or change one', say: 'Edit a schedule here. The bar at the top of the website follows within minutes.' }
  ] },
  { id: 'x-question', who: 'exco', needs: '/community/admin/questions/', group: 'Publish', title: 'Answer a question', sum: 'Reply to a member and choose if everyone may read it.', words: 'reply faq approve', on: ['/community/admin/questions*'], steps: [
    { at: '/community/admin/questions/', sel: ['.filter-form select'], title: 'See what is waiting', say: 'Choose Pending to see the questions without an answer.' },
    { at: '/community/admin/questions/', sel: ['a[href*="/answer/"]'], title: 'Answer', say: 'The gold button opens the question. The person is told when you reply.', missing: 'There are no questions to answer.' },
    { at: '/community/admin/questions/', sel: ['a::Approve'], optional: true, title: 'Make it public', say: 'Approve it only if it has no private details.' }
  ] },
  { id: 'x-shop', who: 'exco', needs: '/business/admin/shop/', group: 'Business', title: 'Sell an item', sum: 'Add it, price it and set how many you have.', words: 'shop product stock price', on: ['/business/admin/shop*', '/business/dashboard'], next: 'x-orders', steps: [
    { at: '/business/admin/shop/', sel: ['a::Add Item'], do: 'tap', title: 'Add an item', say: 'Everything in the shop is listed here.' },
    { at: '/business/admin/shop/create/', sel: ['[name=name]'], do: 'type', text: 'Lab coat, size M', title: 'Name', say: 'Include the size or the type.' },
    { at: '/business/admin/shop/create/', sel: ['[name=price]'], title: 'Price', say: 'In naira. For something free, mark it as free and it becomes a one-tap claim.' },
    { at: '/business/admin/shop/create/', sel: ['[name=stock]', '[name=stock_quantity]', '[name=quantity]'], optional: true, title: 'How many', say: 'The shop stops selling when the stock is finished, so nobody pays for what you do not have.' },
    { at: '/business/admin/shop/create/', sel: ['form button[type=submit]'], do: 'press', title: 'Save', say: 'Press this yourself and the item is on sale.' }
  ] },
  { id: 'x-orders', who: 'exco', needs: '/business/admin/shop-orders/', group: 'Business', title: 'Hand over an order', sum: 'Check the code, give the item and mark it collected.', words: 'qr scanner ticket check in collect', on: ['/business/admin/shop-orders*', '/business/admin/qr-scanner*'], steps: [
    { at: '/business/admin/shop-orders/', sel: ['.filter-form input[name=q]'], do: 'type', text: 'Amina', title: 'Find the order', say: 'Search by name or by the code on their phone.' },
    { at: '/business/admin/shop-orders/', sel: ['.filter-form select[name=status]'], title: 'Paid first', say: 'Choose Paid to see only what is ready to hand over.' },
    { at: '/business/admin/shop-orders/', sel: ['.bulk-actions select'], optional: true, title: 'Mark it collected', say: 'Tick the order, choose Mark Collected and apply.' },
    { at: '/business/admin/qr-scanner/', sel: ['#btn-start'], title: 'For tickets, scan', say: 'At the door, start the camera and point it at the ticket. You can also type the code.' }
  ] },
  { id: 'x-cbt', who: 'exco', needs: '/academics/admin/cbt/questions/', group: 'Academics', title: 'Add test questions', sum: 'One at a time, or hundreds from Excel.', words: 'question bank import csv cbt', on: ['/academics/admin/cbt*', '/dashboard/cbt-studio*'], steps: [
    { at: '/academics/admin/cbt/questions/', sel: ['a::New Question'], title: 'One question', say: 'Write the question, its options and the reason for the answer. The reason is what teaches.' },
    { at: '/academics/admin/cbt/questions/', sel: ['a::Import'], do: 'tap', title: 'Many questions', say: 'For a whole paper, use a spreadsheet.' },
    { at: '/academics/admin/cbt/questions/import/', sel: ['a::template', 'a::sample', 'input[type=file]'], title: 'Use the template', say: 'Download the template, fill it in and upload it here. You see any mistakes before anything is saved.' },
    { at: '/academics/admin/cbt/questions/', sel: ['select[name=quality]'], title: 'Find weak questions', say: 'Questions that almost everyone fails are often wrong themselves. Look at these first.' }
  ] },
  { id: 'x-islamiyya', who: 'exco', needs: '/academics/admin/islamiyya/queue/', group: 'Academics', title: 'Confirm Islamiyya payments', sum: 'Work through the queue and confirm each place.', words: 'registration verify paid waive', on: ['/academics/admin/islamiyya*'], steps: [
    { at: '/academics/admin/islamiyya/queue/', sel: ['.filter-form input[name=q]'], title: 'Find a person', say: 'Search by name, email or application number.' },
    { at: '/academics/admin/islamiyya/queue/', sel: ['.vq-btn.view'], title: 'Look first', say: 'Open the registration and compare the payment with the bank record.', missing: 'Nobody is waiting. The queue is clear.' },
    { at: '/academics/admin/islamiyya/queue/', sel: ['.vq-btn.paid'], optional: true, title: 'Then confirm', say: 'Mark Paid gives them their place and tells them. Do it only after you have seen the money.' },
    { at: '/academics/admin/islamiyya/queue/', sel: ['.vq-btn.waive'], optional: true, title: 'Or waive the fee', say: 'For someone who cannot pay. Your name is recorded with the decision.' }
  ] },
  { id: 'x-studio', who: 'exco', needs: '/dashboard/islam-studio/', group: 'Academics', title: 'Write a Study Hub lesson', sum: 'Modules, lessons and their sources.', words: 'islam lesson module unit studio', on: ['/dashboard/islam-studio*'], steps: [
    { at: '/dashboard/islam-studio/', sel: ['.xis-hero-actions'], title: 'The studio', say: 'Start a module, or manage what is there.' },
    { at: '/dashboard/islam-studio/', sel: ['.xis-module-card', '.xw-module-card'], title: 'Open a module', say: 'Inside are its lessons. Every lesson needs its source from the Quran or an authentic hadith before it goes live.' }
  ] },
  { id: 'x-certificates', who: 'exco', needs: '/dashboard/certificate-studio/', group: 'Academics', title: 'Make certificates', sum: 'Choose a design and fill it in for many people.', words: 'certificate design award generate', on: ['/dashboard/certificate-studio*'], steps: [
    { at: '/dashboard/certificate-studio/*', from: '/dashboard/certificate-studio/', sel: ['.xcs-dcard'], title: 'Choose a design', say: 'Open one to see it large.', missing: 'There is no design yet. Start with a blank one.' },
    { at: '/dashboard/certificate-studio/*', from: '/dashboard/certificate-studio/', sel: ['.xcs-dcard-actions button::Edit'], optional: true, title: 'Make it yours', say: 'Move things, change the words and add a signature.' },
    { at: '/dashboard/certificate-studio/*', from: '/dashboard/certificate-studio/', sel: ['.xcs-dcard-actions button::Generate'], optional: true, title: 'Fill it in', say: 'Add the names, one by one or from a list, and download them all.' }
  ] },
  { id: 'x-roles', who: 'exco', needs: '/dashboard/roles/', group: 'People', title: 'Give someone an office', sum: 'Assign a member and set what the office may do.', words: 'role permission assign executive handover', on: ['/dashboard/roles*', '/governance/assignments*', '/governance/offices*'], steps: [
    { at: '/dashboard/roles/', sel: ['.xw-search input'], title: 'Find the office', say: 'Search by office or by the person who holds it.' },
    { at: '/dashboard/roles/', sel: ['.xw-rank-form'], optional: true, title: 'Order of offices', say: 'The number decides who comes first on the public page.' },
    { at: '/governance/assignments/', sel: ['a::Assign', 'a::New', 'main a.btn', 'h1'], title: 'Assign a member', say: 'The person must already have an account. They see their new menu the next time they open the dashboard.' }
  ] },
  { id: 'x-executives', who: 'exco', needs: '/dashboard/executives/', group: 'People', title: 'Update the executives page', sum: 'Photos, offices and manifestos of this session.', words: 'exco profile photo manifesto', on: ['/dashboard/executives*', '/community/admin/executives*'], steps: [
    { at: '/dashboard/executives/', sel: ['.xw-picker-trigger'], title: 'Choose the session', say: 'Past sessions stay on record. The home page shows the newest one.' },
    { at: '/dashboard/executives/', sel: ['button::New executive'], title: 'Add a person', say: 'Use a clear portrait with the face in the upper half.' },
    { at: '/dashboard/executives/', sel: ['.xw-row button::Edit'], optional: true, title: 'Or edit one', say: 'Correct a name, an office or a manifesto here.' }
  ] },
  { id: 'x-backup', who: 'exco', needs: '/dashboard/datahub/', group: 'People', title: 'Back up the records', sum: 'Download everything, or one table.', words: 'export import zip csv data', on: ['/dashboard/datahub*'], steps: [
    { at: '/dashboard/datahub/', sel: ['button::Download ZIP'], title: 'Everything in one file', say: 'Choose what to include, then download. The file holds private details, so keep it somewhere safe.' },
    { at: '/dashboard/datahub/', sel: ['button::Preview import'], title: 'Bring data back', say: 'You always see what will change before anything is changed.' }
  ] }
];
