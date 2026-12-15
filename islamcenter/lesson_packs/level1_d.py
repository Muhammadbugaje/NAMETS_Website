"""Level 1 lesson packs, part D (lessons 19-23).

Friday, the names of God, the prayer, ablution and the qibla. Each pack is
a complete lesson with objectives, four sections, a verse, a hadith, key
terms, sources and six quiz items.
"""

PACKS = {

    'Friday prayer': {
        'one_line': 'The weekly gathering: its obligation, its etiquette, '
                    'and why it is different from the other prayers.',
        'objectives': [
            'Explain the command and status of Jumu’ah from 62:9–10.',
            'Describe the khutbah and the two rak’ahs that follow it.',
            'List the conditions and the valid excuses for attending.',
            'Correct the idea that Friday is a day of rest rather than a day of gathering.',
        ],
        'hook': (
            "Friday has a shape you can feel. The market thins, the streets "
            "near the mosque fill, and the same men who argue about football "
            "all week stand shoulder to shoulder without a gap. The day is "
            "not a Muslim Sabbath: the Qur'an commands the gathering and then "
            "sends people back into the world. It is a weekly reset of "
            "allegiance, not a weekly escape from work."
        ),
        'beats': [
            ('The command and the day', (
                "“O you who have believed, when the call is made for the "
                "prayer on the day of Jumu'ah, then proceed to the remembrance "
                "of Allah and leave trade. That is better for you, if you only "
                "knew. And when the prayer has been concluded, disperse within "
                "the land and seek from the bounty of Allah, and remember "
                "Allah often that you may succeed” (62:9–10).\\n\\n"
                "The command is to stop trading at the call, gather, listen "
                "and pray — then return to ordinary life. Friday is not a "
                "day of idleness. The Prophet ﷺ said, “The best day on which "
                "the sun has risen is Friday” (Sahih Muslim 854), and he "
                "called it a day of gathering, forgiveness and supplication. "
                "The weekly rhythm is part of the religion's design: a "
                "community that meets every seven days cannot drift into "
                "strangers."
            )),
            ('The khutbah and the prayer', (
                "The Jumu'ah prayer is two rak'ahs with a khutbah before them. "
                "The khutbah is not a lecture appended to the prayer; it is "
                "part of the gathering, and listening to it is part of the "
                "worship. The Prophet ﷺ said, “If you say to your companion, "
                "'Listen,' while the imam is delivering the khutbah, you have "
                "engaged in idle talk” (Sahih al-Bukhari 934). That is how "
                "seriously the silence is treated.\\n\\n"
                "The sermon itself should be short enough to hold attention "
                "and substantive enough to teach. The Prophet ﷺ preached with "
                "a raised voice and a face that showed feeling, and he did not "
                "make it long. A community that leaves the mosque with one "
                "clear idea and one practice for the week has been served "
                "better than one that hears an hour of rhetoric."
            )),
            ('Who must attend', (
                "Jumu'ah is obligatory on adult Muslim men who are resident, "
                "healthy and able to attend. It is not obligatory on women, "
                "children, the sick or the traveller, though women may attend "
                "and the Prophet ﷺ encouraged them to share the gathering. A "
                "person who is excused does not carry guilt; a person who is "
                "able and repeatedly absent has missed a weekly obligation "
                "and a weekly gift.\\n\\n"
                "The conditions are practical: the mosque must be reachable, "
                "the route safe, the person free of a duty that cannot wait. "
                "If a community has no established Jumu'ah, the scholars "
                "discuss whether a traveller or a small group may establish "
                "it. The point is not to invent excuses, and not to turn the "
                "excuses into a second religion. Ask your local imam about "
                "your situation."
            )),
            ('Etiquette and the rest of Friday', (
                "The Sunnah begins before the prayer: bathe, wear clean "
                "clothes, use perfume, arrive early, and walk calmly. The "
                "Prophet ﷺ said, “Whoever performs ghusl on Friday, then comes "
                "to the mosque, prays what is decreed for him, then listens "
                "until the imam finishes his khutbah, his sins between that "
                "Friday and the next are forgiven” (Sahih al-Bukhari 883).\\n\\n"
                "The day also carries private worship: sending blessings on "
                "the Prophet ﷺ, reading Surah al-Kahf, and making du'a in the "
                "last hour before Maghrib. None of these replaces the "
                "gathering. And when the prayer ends, the Qur'an sends you "
                "back to work and family — Friday is a pause that reorders the "
                "week, not a hole in it."
            )),
        ],
        'text': (
            'يَا أَيُّهَا الَّذِينَ آمَنُوا إِذَا نُودِيَ لِلصَّلَاةِ مِن يَوْمِ '
            'الْجُمُعَةِ فَاسْعَوْا إِلَىٰ ذِكْرِ اللَّهِ وَذَرُوا الْبَيْعَ',
            'O you who have believed, when [the adhan] is called for the '
            'prayer on the day of Jumu’ah, then proceed to the remembrance of '
            'Allah and leave trade.',
            '62:9',
            "The verse commands the gathering and the pause in trade, then "
            "immediately sends the community back to work. Worship and "
            "worldly labour are not enemies; the pause orders both."
        ),
        'hadith': (
            'The best day on which the sun has risen is Friday.',
            'Sahih Muslim 854',
            'H — sahih',
        ),
        'turn': (
            "This Friday, arrive ten minutes before the khutbah. Put your "
            "phone away before you enter, greet someone you do not know, and "
            "leave with one sentence you can repeat to your family. After the "
            "prayer, do one errand for someone else before you go home."
        ),
        'slip': (
            "**“Friday is the Muslim day off.”** The Qur'an commands the "
            "gathering and then says, “disperse within the land and seek from "
            "the bounty of Allah” (62:10). Friday is a day of worship and "
            "work, not a Sabbath of inactivity. The rest is in the prayer, "
            "not in the whole day."
        ),
        'practice': (
            "For four Fridays, keep a small card with three lines: arrive "
            "early, listen without speaking, act on one point. At the end of "
            "the month, write down what changed. If you have missed Jumu'ah "
            "repeatedly, speak to an imam about the reasons rather than "
            "letting the absence become normal."
        ),
        'recap': [
            'Jumu’ah is commanded in 62:9–10.',
            'It is two rak’ahs with a khutbah before the prayer.',
            'Listening to the khutbah is part of the worship.',
            'Men who are able must attend; women and the excused may attend.',
            'Friday sends the community back to work, not away from it.',
        ],
        'check': [
            ('What does 62:10 command after the Friday prayer?',
             'To disperse in the land, seek Allah’s bounty and remember Him '
             'often.'),
            ('What is the ruling on talking during the khutbah?',
             'It is forbidden; even telling someone to listen counts as idle '
             'talk (Bukhari 934).'),
            ('Who is excused from Jumu’ah?',
             'Women, children, the sick, travellers and anyone unable to '
             'attend without harm or neglecting a necessary duty.'),
        ],
        'key_terms': [
            ('Jumu’ah', 'The Friday congregational prayer.'),
            ('Khutbah', 'The sermon delivered before the Jumu’ah prayer.'),
            ('Ghusl', 'The full ritual bath.'),
            ('Jama’ah', 'The congregation.'),
        ],
        'sources': [
            {'citation': 'Qur’an 62:9–10', 'kind': 'quran', 'grade': 'quran',
             'note': 'The command to gather and return to work.'},
            {'citation': 'Sahih Muslim 854', 'kind': 'hadith', 'grade': 'sahih',
             'note': 'The excellence of Friday.'},
            {'citation': 'Sahih al-Bukhari 934', 'kind': 'hadith', 'grade': 'sahih',
             'note': 'Silence during the khutbah.'},
            {'citation': 'Sahih al-Bukhari 883', 'kind': 'hadith', 'grade': 'sahih',
             'note': 'Ghusl, early arrival and listening.'},
        ],
        'quiz': [
            {
                'text': 'The Jumu’ah prayer is…',
                'options': ['two rak’ahs after the khutbah', 'four rak’ahs before the khutbah',
                            'three rak’ahs at noon', 'a single rak’ah'],
                'correct_index': 0,
                'explanation': 'It is two rak’ahs, with the sermon before the prayer.',
                'section': 'The khutbah and the prayer',
                'difficulty': 'easy',
            },
            {
                'text': 'What does 62:10 command after the prayer?',
                'options': ['Disperse and seek Allah’s bounty',
                            'Remain in the mosque until night',
                            'Fast the rest of the day',
                            'Avoid all work'],
                'correct_index': 0,
                'explanation': 'The verse sends the community back to ordinary life with remembrance.',
                'section': 'The command and the day',
                'difficulty': 'easy',
            },
            {
                'text': 'Talking during the khutbah is…',
                'options': ['forbidden, even to tell someone to listen',
                            'allowed if you whisper',
                            'required to greet latecomers',
                            'allowed for men only'],
                'correct_index': 0,
                'explanation': 'Bukhari 934 treats even “listen” as idle talk during the sermon.',
                'section': 'The khutbah and the prayer',
                'difficulty': 'medium',
            },
            {
                'text': 'Which person is not obligated to attend Jumu’ah?',
                'options': ['A healthy resident man', 'A traveller',
                            'A man with a car', 'A man who lives near the mosque'],
                'correct_index': 1,
                'explanation': 'Travel is a valid excuse; the obligation is on resident, able men.',
                'section': 'Who must attend',
                'difficulty': 'medium',
            },
            {
                'text': 'Which act belongs to the Sunnah of Friday?',
                'options': ['Ghusl and early arrival', 'Skipping work all day',
                            'Eating before the khutbah only', 'Praying four rak’ahs instead'],
                'correct_index': 0,
                'explanation': 'The Sunnah includes bathing, clean clothes, early arrival and listening.',
                'section': 'Etiquette and the rest of Friday',
                'difficulty': 'medium',
            },
            {
                'text': 'What is the best summary of Friday?',
                'options': ['A weekly gathering that reorders the week',
                            'A weekly holiday from all work',
                            'A private prayer at home',
                            'A day only for the imam'],
                'correct_index': 0,
                'explanation': 'The day is a pause for worship that sends people back to life.',
                'section': 'Etiquette and the rest of Friday',
                'difficulty': 'hard',
            },
        ],
    },

    'Names of God (selected)': {
        'one_line': 'The ninety-nine names: how to use them, what they mean, '
                    'and the two errors to avoid.',
        'objectives': [
            'Explain the Qur’anic command to call on Allah by His names (7:180).',
            'Explain the meaning of selected names, including al-Rahman and al-Wadud.',
            'Describe the hadith of the ninety-nine names without turning it into a charm.',
            'Avoid both denying the names and imagining them as separate gods.',
        ],
        'hook': (
            "A child calls “Mum” and means food, safety, warmth and the person "
            "who knows where everything is. One word carries a relationship. "
            "The names of Allah work in the opposite direction: they are how "
            "revelation teaches us who He is, one attribute at a time. They "
            "are not a password and not a collection of mascots. They are the "
            "grammar of prayer."
        ),
        'beats': [
            ('The command and the list', (
                "“And to Allah belong the best names, so invoke Him by them” "
                "(7:180). The Qur'an also says, “Say, call upon Allah or call "
                "upon the Most Merciful — whichever you call, to Him belong "
                "the best names” (17:110). The names are not a secret code; "
                "they are the revealed vocabulary of address.\\n\\n"
                "The Prophet ﷺ said, “Allah has ninety-nine names; whoever "
                "memorises them will enter Paradise” (Sahih al-Bukhari 2736). "
                "The scholars explain *memorises* as learning their meanings, "
                "believing them and acting on them — not merely reciting a "
                "list. The famous list in Sunan al-Tirmidhi is one narration, "
                "not the only names in the Qur'an and Sunnah. The number is a "
                "promise of comprehensiveness, not a ceiling on Allah's "
                "attributes."
            )),
            ('Mercy at the centre', (
                "The two names that open almost every surah are *al-Rahman* and "
                "*al-Rahim*. Both come from the root *r-h-m*, mercy, but they "
                "are not synonyms. Al-Rahman describes the vast, encompassing "
                "mercy that reaches all creation; al-Rahim describes the "
                "special mercy that meets the believer. The Qur'an says, “The "
                "Most Merciful taught the Qur'an” (55:1–2) — revelation itself "
                "is an act of mercy.\\n\\n"
                "This is why the basmalah is not a formula mumbled at the start "
                "of a task. It is a claim about the One you are asking to "
                "accompany you. A person who begins with mercy is less likely "
                "to begin with arrogance. The names do not make Allah "
                "sentimental; they make Him near enough to call and great "
                "enough to trust."
            )),
            ('Sovereignty and peace', (
                "*Al-Malik* is the Sovereign, the One who owns and governs. "
                "*Al-Quddus* is the Holy, far above every defect. *Al-Salam* is "
                "Peace, the source of soundness and safety. These three names "
                "answer three human fears: that the world is chaos, that "
                "nothing is pure, and that there is no safe place.\\n\\n"
                "The Qur'an names Allah as the One who “formed you and made "
                "your forms good” (64:3) and who “is over all things "
                "competent” (67:1). The names do not flatter power; they "
                "purify it. A ruler who forgets al-Malik becomes a tyrant; a "
                "person who forgets al-Quddus becomes careless about justice. "
                "To call Allah by these names is to measure every other "
                "authority against them."
            )),
            ('Forgiveness and love', (
                "*Al-Ghaffar* is the Most Forgiving, the One who covers faults "
                "again and again. *Al-Wadud* is the Most Loving, the One who "
                "loves His servants and is loved by them. The Qur'an joins "
                "them: “Ask forgiveness of your Lord and turn to Him in "
                "repentance. Indeed, my Lord is Merciful and Loving” (11:90). "
                "The combination is the heart of the religion: we are never "
                "too far to return, and the return is met with love.\\n\\n"
                "Two errors surround the names. The first is denial: treating "
                "them as metaphors with no meaning, so that prayer becomes "
                "address to an abstraction. The second is incarnation: "
                "imagining each name as a separate being or a picture of God. "
                "The names are Allah's own descriptions of Himself — real, "
                "revealed, and unlike anything in creation (42:11)."
            )),
        ],
        'text': (
            'وَلِلَّهِ الْأَسْمَاءُ الْحُسْنَىٰ فَادْعُوهُ بِهَا',
            'And to Allah belong the best names, so invoke Him by them.',
            '7:180',
            "The verse is a command to use the names in supplication. It also "
            "warns against those who deviate concerning them, which is why the "
            "names must be learned from revelation, not invented."
        ),
        'hadith': (
            'Allah has ninety-nine names; whoever memorises them will enter '
            'Paradise.',
            'Sahih al-Bukhari 2736',
            'H — sahih',
        ),
        'turn': (
            "Choose three names you do not understand well. For each, write "
            "the meaning in one sentence, then write a situation in your life "
            "where that name should change how you act. Use one of them in "
            "your du'a each day this week."
        ),
        'slip': (
            "**“The ninety-nine names are a magic list; reciting them is "
            "enough.”** The hadith says *memorises*, and the scholars explain "
            "that as understanding, belief and action. A person who recites "
            "al-Ghaffar while refusing to forgive others has learned the "
            "sound, not the name. The names are meant to reshape the one who "
            "calls."
        ),
        'practice': (
            "For one week, begin every prayer with a different pair of names "
            "and one sentence of meaning: “O Rahman, O Rahim, I stand before "
            "the mercy that brought me here.” Keep a notebook of the names "
            "you meet in the Qur'an and add one meaning a day."
        ),
        'recap': [
            'The names are revealed and are used in supplication (7:180).',
            'The hadith of ninety-nine names is about understanding and action.',
            'Al-Rahman and al-Rahim describe the breadth and closeness of mercy.',
            'Al-Malik, al-Quddus and al-Salam purify power, holiness and peace.',
            'Al-Ghaffar and al-Wadud join forgiveness to love.',
        ],
        'check': [
            ('What does it mean to “memorise” the names in the hadith?',
             'To learn their meanings, believe them and act on them — not only '
             'to recite a list.'),
            ('What is the difference between al-Rahman and al-Rahim?',
             'Al-Rahman is the vast mercy that encompasses creation; al-Rahim '
             'is the special mercy that meets the believer.'),
            ('Name the two errors the lesson warns against.',
             'Denial of the names’ meaning (ta’til) and imagining them as '
             'separate beings or likenesses (tashbih).'),
        ],
        'key_terms': [
            ('Al-Rahman', 'The Most Merciful; the encompassing mercy.'),
            ('Al-Rahim', 'The Especially Merciful; mercy toward believers.'),
            ('Al-Malik', 'The Sovereign, owner and governor.'),
            ('Al-Quddus', 'The Holy, far above every defect.'),
            ('Al-Wadud', 'The Most Loving.'),
        ],
        'sources': [
            {'citation': 'Qur’an 7:180', 'kind': 'quran', 'grade': 'quran',
             'note': 'Call on Allah by His names.'},
            {'citation': 'Qur’an 17:110', 'kind': 'quran', 'grade': 'quran',
             'note': 'Allah and al-Rahman are names of the same Lord.'},
            {'citation': 'Qur’an 11:90', 'kind': 'quran', 'grade': 'quran',
             'note': 'Forgiving and Loving.'},
            {'citation': 'Sahih al-Bukhari 2736', 'kind': 'hadith', 'grade': 'sahih',
             'note': 'The ninety-nine names.'},
        ],
        'quiz': [
            {
                'text': 'The Qur’an commands Muslims to call on Allah by…',
                'options': ['His best names', 'the names of angels',
                            'the names of prophets', 'invented titles'],
                'correct_index': 0,
                'explanation': '7:180 commands invocation through the revealed names.',
                'section': 'The command and the list',
                'difficulty': 'easy',
            },
            {
                'text': 'How many names are mentioned in the hadith of Bukhari 2736?',
                'options': ['Ninety-nine', 'One hundred', 'Forty', 'Seventy'],
                'correct_index': 0,
                'explanation': 'The hadith names ninety-nine, with the promise of Paradise for the one who learns them.',
                'section': 'The command and the list',
                'difficulty': 'easy',
            },
            {
                'text': 'Which pair describes the breadth and nearness of mercy?',
                'options': ['Al-Rahman and al-Rahim', 'Al-Malik and al-Quddus',
                            'Al-Ghaffar and al-Malik', 'Al-Salam and al-Wadud'],
                'correct_index': 0,
                'explanation': 'Both come from r-h-m, with distinct scopes.',
                'section': 'Mercy at the centre',
                'difficulty': 'medium',
            },
            {
                'text': 'What does al-Quddus mean?',
                'options': ['The Holy, far above every defect', 'The Strong',
                            'The Provider', 'The Avenger'],
                'correct_index': 0,
                'explanation': 'Quddus is holiness and transcendence.',
                'section': 'Sovereignty and peace',
                'difficulty': 'medium',
            },
            {
                'text': 'Which two errors does the lesson name?',
                'options': ['Denial of meaning and imagining likeness',
                            'Memorising and acting',
                            'Calling and supplicating',
                            'Reading and teaching'],
                'correct_index': 0,
                'explanation': 'Ta’til empties the names; tashbih makes them like creation.',
                'section': 'Forgiveness and love',
                'difficulty': 'hard',
            },
            {
                'text': 'What is the best way to “learn” a name of Allah?',
                'options': ['Understand it, believe it and let it shape your conduct',
                            'Recite it without meaning',
                            'Write it on a charm',
                            'Use it only in public'],
                'correct_index': 0,
                'explanation': 'The names are meant to transform the one who calls.',
                'section': 'The command and the list',
                'difficulty': 'hard',
            },
        ],
    },

    'Prayer for beginners': {
        'one_line': 'How to pray: the movements, the words, and the habits '
                    'that make the five prayers stick.',
        'objectives': [
            'Describe the five daily prayers and their times.',
            'Perform the basic movements and say the essential words.',
            'Explain the conditions and pillars of a valid prayer.',
            'Build a realistic routine for the first month.',
        ],
        'hook': (
            "The first prayer is mostly logistics. Which way is the qibla? "
            "Where do the hands go? What do you say in the second rak'ah? The "
            "good news is that the prayer is short, the essentials are few, "
            "and the Prophet ﷺ gave one sentence that settles most of the "
            "anxiety: “Pray as you have seen me pray” (Sahih al-Bukhari 631). "
            "You are not inventing a ritual; you are joining one."
        ),
        'beats': [
            ('Five times, one direction', (
                "The five prayers are Fajr (before sunrise), Dhuhr (after "
                "midday), Asr (mid-afternoon), Maghrib (just after sunset) and "
                "Isha (at night). The Qur'an says, “Indeed, prayer has been "
                "decreed upon the believers a decree of specified times” "
                "(4:103). Each prayer has a window; praying outside the window "
                "is a different act.\\n\\n"
                "Before prayer: ritual purity (wudu or ghusl), a clean place, "
                "clothing that covers the body, facing the qibla, and the "
                "intention in the heart. The intention is not a formula to be "
                "said aloud; it is knowing which prayer you are standing for. "
                "If you are new, learn one prayer at a time. Fajr is two "
                "rak'ahs, Dhuhr four, Asr four, Maghrib three, Isha four."
            )),
            ('The movements', (
                "The prayer opens with the takbir — “Allahu akbar” — and the "
                "hands raised. Then you stand, recite Surah al-Fatiha and "
                "another passage, bow (*ruku'*), rise, prostrate (*sujud*), "
                "sit, prostrate again, and repeat for the required number of "
                "rak'ahs. The sitting after the second rak'ah includes the "
                "tashahhud; the prayer closes with the salam to the right and "
                "left.\\n\\n"
                "The movements are not a workout; each posture has a meaning. "
                "Standing is presence, bowing is reverence, prostration is the "
                "closest a servant comes to the ground before his Lord. The "
                "Prophet ﷺ said, “The closest a servant comes to his Lord is "
                "when he is prostrating, so make plenty of du'a then” (Sahih "
                "Muslim 482). Do not rush the prostration. It is the part "
                "that changes people."
            )),
            ('The words', (
                "Surah al-Fatiha is recited in every rak'ah. It is a dialogue: "
                "praise, then the declaration that worship and help belong to "
                "Allah, then the request for the straight path. After it, "
                "recite a short surah or a few verses. In bowing say "
                "*Subhana rabbiyal-'azim* (Glory to my Lord, the Most Great); "
                "in prostration, *Subhana rabbiyal-a'la* (Glory to my Lord, the "
                "Most High). The tashahhud and the closing salam complete the "
                "prayer.\\n\\n"
                "Learn the words in small blocks and say them slowly. It is "
                "better to pray four short rak'ahs with understanding than "
                "four long ones in a race. If you do not yet know a phrase, "
                "say what you know and keep learning; the prayer is not "
                "invalid because your Arabic is imperfect. What is required "
                "is the sincere attempt, not a perfect accent."
            )),
            ('Making it stick', (
                "The Prophet ﷺ said that prayer in congregation is "
                "twenty-five times better than prayer alone (Sahih al-Bukhari "
                "645). That is a strong argument for the mosque, especially "
                "for Fajr and Isha, which are the hardest and the most "
                "rewarding. Use an alarm, a prayer app, a friend who calls "
                "you, and a place at home that is only for prayer. Habit "
                "grows from environment more than from willpower.\\n\\n"
                "When you miss a prayer, pray it as soon as you remember. Do "
                "not let one missed prayer become a missed week. The Prophet "
                "ﷺ said, “Whoever forgets a prayer or sleeps through it, let "
                "him pray it when he remembers; there is no expiation for it "
                "except that” (Sahih Muslim 684). The door is open; walk "
                "through it."
            )),
        ],
        'text': (
            'فَإِذَا قَضَيْتُمُ الصَّلَاةَ فَاذْكُرُوا اللَّهَ قِيَامًا '
            'وَقُعُودًا وَعَلَىٰ جُنُوبِكُمْ ۚ فَإِذَا اطْمَأْنَنتُمْ '
            'فَأَقِيمُوا الصَّلَاةَ',
            'And when you have completed the prayer, remember Allah standing, '
            'sitting, or [lying] on your sides. But when you become secure, '
            're-establish [regular] prayer.',
            '4:103',
            "The verse ties prayer to the rhythms of safety and danger, then "
            "returns to the fixed times. Prayer is not an emergency ritual; "
            "it is the constant structure of the day."
        ),
        'hadith': (
            'Pray as you have seen me pray.',
            'Sahih al-Bukhari 631',
            'H — sahih',
        ),
        'turn': (
            "This week, pray one prayer a day at the mosque or in "
            "congregation. Before each prayer, pause for five seconds and name "
            "the prayer in your heart. After each prayer, sit for one minute "
            "without moving. The pause is part of the training."
        ),
        'slip': (
            "**“My Arabic is bad, so my prayer does not count.”** The prayer "
            "requires what you can do, not what you cannot. The companion who "
            "could not recite well was taught what to say, and the Prophet ﷺ "
            "did not turn him away. Learn a little, pray with it, and add "
            "more. Perfection is not the entrance fee."
        ),
        'practice': (
            "Write the five prayer times on a card and put it where you will "
            "see it. For thirty days, tick each prayer after you pray it. At "
            "the end of the month, do not count the misses; look at the "
            "pattern. Then choose the one prayer you most often delay and "
            "change one thing about your routine to protect it."
        ),
        'recap': [
            'Five prayers, each with a fixed window of time.',
            'Purity, clothing, place, qibla and intention precede the prayer.',
            'The movements run from takbir to salam.',
            'Al-Fatiha is recited in every rak’ah.',
            'Congregation carries great reward; missed prayers are made up immediately.',
        ],
        'check': [
            ('Name the five daily prayers and their general times.',
             'Fajr before sunrise, Dhuhr after midday, Asr mid-afternoon, '
             'Maghrib after sunset, Isha at night.'),
            ('What are the conditions before prayer?',
             'Purity, covering, a clean place, facing the qibla and the '
             'intention.'),
            ('What did the Prophet ﷺ say about the closest a servant comes to Allah?',
             'It is in prostration (Sahih Muslim 482).'),
        ],
        'key_terms': [
            ('Rak’ah', 'A unit of prayer, from standing to the two prostrations.'),
            ('Qibla', 'The direction of the Kaaba in Makkah.'),
            ('Sujud', 'Prostration.'),
            ('Tashahhud', 'The testimony recited while sitting in prayer.'),
            ('Jama’ah', 'Congregational prayer.'),
        ],
        'sources': [
            {'citation': 'Qur’an 4:103', 'kind': 'quran', 'grade': 'quran',
             'note': 'Prayer at fixed times.'},
            {'citation': 'Sahih al-Bukhari 631', 'kind': 'hadith', 'grade': 'sahih',
             'note': 'Pray as you have seen me pray.'},
            {'citation': 'Sahih Muslim 482', 'kind': 'hadith', 'grade': 'sahih',
             'note': 'The closeness of prostration.'},
            {'citation': 'Sahih Muslim 684', 'kind': 'hadith', 'grade': 'sahih',
             'note': 'Making up a missed prayer.'},
        ],
        'quiz': [
            {
                'text': 'How many rak’ahs is Maghrib?',
                'options': ['Three', 'Two', 'Four', 'Five'],
                'correct_index': 0,
                'explanation': 'Maghrib is three rak’ahs; Fajr is two and the others are four.',
                'section': 'Five times, one direction',
                'difficulty': 'easy',
            },
            {
                'text': 'Which surah is recited in every rak’ah?',
                'options': ['Al-Fatiha', 'Al-Ikhlas', 'Al-Falaq', 'Al-Kahf'],
                'correct_index': 0,
                'explanation': 'Al-Fatiha is the opening of every unit of prayer.',
                'section': 'The words',
                'difficulty': 'easy',
            },
            {
                'text': 'The closest a servant comes to Allah is in…',
                'options': ['prostration', 'standing', 'sitting', 'the salam'],
                'correct_index': 0,
                'explanation': 'The Prophet ﷺ said it is in sujud (Muslim 482).',
                'section': 'The movements',
                'difficulty': 'medium',
            },
            {
                'text': 'Congregational prayer is better than prayer alone by…',
                'options': ['twenty-five times', 'two times', 'ten times', 'one hundred times'],
                'correct_index': 0,
                'explanation': 'The hadith promises twenty-five times the reward (Bukhari 645).',
                'section': 'Making it stick',
                'difficulty': 'medium',
            },
            {
                'text': 'What should you do if you sleep through a prayer?',
                'options': ['Pray it when you remember', 'Skip it until the next day',
                            'Pay charity instead', 'Repeat the whole day'],
                'correct_index': 0,
                'explanation': 'The Prophet ﷺ said to pray it when one remembers (Muslim 684).',
                'section': 'Making it stick',
                'difficulty': 'medium',
            },
            {
                'text': 'A new Muslim cannot recite Arabic well. What is the sound advice?',
                'options': ['Learn gradually and pray with what you know',
                            'Do not pray until perfect',
                            'Pray only in translation',
                            'Ask someone else to pray for you'],
                'correct_index': 0,
                'explanation': 'The prayer requires sincere effort, not perfect recitation.',
                'section': 'The words',
                'difficulty': 'hard',
            },
        ],
    },

    'Ablution (wudu)': {
        'one_line': 'The washing before prayer: its steps, its meaning, and '
                    'what breaks it.',
        'objectives': [
            'Describe the obligations and Sunnah steps of wudu from 5:6.',
            'Perform wudu in the correct order.',
            'Explain what invalidates wudu.',
            'Connect cleanliness of the body to readiness of the heart.',
        ],
        'hook': (
            "The tap before the prayer is a threshold. You leave the noise of "
            "the day, wash what the world has touched, and come back to the "
            "prayer mat as someone who has paused. Wudu is not a magic rinse "
            "and not a performance of piety. It is the body getting ready for "
            "a meeting, in the same way you would wash before meeting someone "
            "you respect."
        ),
        'beats': [
            ('The verse and its order', (
                "“O you who have believed, when you rise to [perform] prayer, "
                "wash your faces and your forearms to the elbows and wipe over "
                "your heads and wash your feet to the ankles” (5:6). The four "
                "obligations are clear: face, arms to the elbows, wiping the "
                "head, and feet to the ankles. The order is part of the "
                "verse's instruction.\\n\\n"
                "The Sunnah adds the details: wash the hands first, rinse the "
                "mouth, clean the nose, wash the right before the left, and "
                "repeat three times where that is easy. The Prophet ﷺ "
                "performed wudu in this way and said, “Whoever performs wudu "
                "like this, his sins will depart from his body until they come "
                "out from under his nails” (Sahih Muslim 245). The outward "
                "washing is a sign of an inward request."
            )),
            ('How to perform it', (
                "Begin with the intention and “Bismillah”. Wash the hands three "
                "times, then the mouth, then the nose, then the face from the "
                "hairline to the chin and ear to ear. Wash the right arm to "
                "the elbow, then the left. Wipe the head with wet hands, then "
                "the ears. Wash the right foot to the ankle, then the left. "
                "Do not let the water run unnecessarily; the Prophet ﷺ used a "
                "small amount and discouraged waste (Sahih al-Bukhari 198).\\n\\n"
                "If you are unsure whether a step was done, do it again. If "
                "you are unsure whether wudu is still valid, the principle is "
                "that certainty is not removed by doubt. Wudu is a means, not "
                "an end: the point is to arrive at the prayer present, not to "
                "spend ten minutes at the tap."
            )),
            ('What breaks it', (
                "Wudu is invalidated by anything that exits from the front or "
                "the back — urine, stool, wind — by deep sleep in which "
                "awareness is lost, and by loss of consciousness. Sexual "
                "impurity requires *ghusl*, the full bath, not merely wudu. "
                "Menstruation and postnatal bleeding prevent prayer and "
                "fasting until they end, after which ghusl is required.\\n\\n"
                "Minor doubts do not break wudu. If you think you may have "
                "passed wind but are not sure, you do not need to repeat wudu. "
                "The Prophet ﷺ was asked about a person who imagines something "
                "during prayer and said not to leave until he hears a sound "
                "or smells an odour (Sahih al-Bukhari 137). The religion does "
                "not require you to obey every anxious thought."
            )),
            ('Cleanliness and intention', (
                "The Prophet ﷺ said, “Cleanliness is half of faith” (Sahih "
                "Muslim 223). The Arabic *tahur* covers both physical purity "
                "and the purity of intention. Wudu does not clean the heart, "
                "but it prepares the body to stand before the One who sees the "
                "heart. The two go together: a person who washes carefully "
                "but prays distractedly has done the first half; a person who "
                "prays with attention but neglects the washing has missed a "
                "condition.\\n\\n"
                "When water is unavailable or harmful, *tayammum* replaces "
                "wudu: strike clean earth, wipe the face and hands (5:6). The "
                "verse ends, “Allah does not intend to make difficulty for "
                "you, but He intends to purify you.” The law is a path, not a "
                "trap."
            )),
        ],
        'text': (
            'يَا أَيُّهَا الَّذِينَ آمَنُوا إِذَا قُمْتُمْ إِلَى الصَّلَاةِ '
            'فَاغْسِلُوا وُجُوهَكُمْ وَأَيْدِيَكُمْ إِلَى الْمَرَافِقِ',
            'O you who have believed, when you rise to [perform] prayer, wash '
            'your faces and your forearms to the elbows.',
            '5:6',
            "The verse names the obligations and ends with the purpose: "
            "purification and gratitude, not hardship. Wudu is a condition of "
            "prayer and a reminder of the cleanliness the heart also needs."
        ),
        'hadith': (
            'Cleanliness is half of faith.',
            'Sahih Muslim 223',
            'H — sahih',
        ),
        'turn': (
            "Perform wudu slowly once this week, naming each step in your "
            "mind as you do it. Then pray two rak'ahs before the water dries. "
            "Notice whether the slowness changes the prayer. Write one "
            "sentence about the difference."
        ),
        'slip': (
            "**“If I doubt my wudu, I must repeat it.”** Doubt alone does not "
            "break purity. The principle is that certainty is not removed by "
            "uncertainty. If you are sure you broke it, repeat; if you only "
            "suspect, continue. The religion is built on clear knowledge, not "
            "on anxious repetition."
        ),
        'practice': (
            "Keep a small bottle of water and a clean towel where you pray. "
            "For one week, do wudu without rushing and without using more "
            "water than you need. At the end of the week, note which step you "
            "usually skip, and fix that one."
        ),
        'recap': [
            'The obligations of wudu are face, arms, head and feet (5:6).',
            'The Sunnah adds order, repetition and the right before the left.',
            'Wudu is broken by exits, deep sleep and loss of consciousness.',
            'Doubt does not break wudu; certainty does.',
            'Tayammum replaces water when water is unavailable or harmful.',
        ],
        'check': [
            ('Name the four obligations of wudu from 5:6.',
             'Washing the face, the arms to the elbows, wiping the head, and '
             'washing the feet to the ankles.'),
            ('What is the difference between wudu and ghusl?',
             'Wudu is the partial washing for prayer; ghusl is the full bath '
             'required after sexual impurity, menstruation and similar states.'),
            ('What do you do if you are unsure whether your wudu is still valid?',
             'Continue; doubt does not remove certainty. Repeat only if you '
             'are sure it was broken.'),
        ],
        'key_terms': [
            ('Wudu', 'The ritual washing before prayer.'),
            ('Ghusl', 'The full ritual bath.'),
            ('Tayammum', 'Dry ablution with clean earth when water is unavailable.'),
            ('Taharah', 'Ritual purity.'),
        ],
        'sources': [
            {'citation': 'Qur’an 5:6', 'kind': 'quran', 'grade': 'quran',
             'note': 'The obligations of wudu and tayammum.'},
            {'citation': 'Sahih Muslim 223', 'kind': 'hadith', 'grade': 'sahih',
             'note': 'Cleanliness is half of faith.'},
            {'citation': 'Sahih Muslim 245', 'kind': 'hadith', 'grade': 'sahih',
             'note': 'The forgiveness connected to wudu.'},
            {'citation': 'Sahih al-Bukhari 137', 'kind': 'hadith', 'grade': 'sahih',
             'note': 'Doubt during prayer does not break purity.'},
        ],
        'quiz': [
            {
                'text': 'Which of these is an obligation of wudu?',
                'options': ['Washing the face', 'Rinsing the mouth',
                            'Cleaning the ears', 'Washing three times'],
                'correct_index': 0,
                'explanation': 'The four obligations are face, arms, head and feet; the rest are Sunnah.',
                'section': 'The verse and its order',
                'difficulty': 'easy',
            },
            {
                'text': 'How many times is it Sunnah to wash the hands at the start?',
                'options': ['Three', 'One', 'Seven', 'Ten'],
                'correct_index': 0,
                'explanation': 'The Sunnah is three where easy, beginning with the hands.',
                'section': 'How to perform it',
                'difficulty': 'easy',
            },
            {
                'text': 'Which of these requires ghusl rather than wudu?',
                'options': ['Sexual impurity', 'Passing wind', 'Deep sleep', 'Touching the nose'],
                'correct_index': 0,
                'explanation': 'Sexual impurity requires the full bath; the others break wudu.',
                'section': 'What breaks it',
                'difficulty': 'medium',
            },
            {
                'text': 'What replaces wudu when water is unavailable?',
                'options': ['Tayammum', 'Ghusl', 'Nothing', 'A dry towel'],
                'correct_index': 0,
                'explanation': '5:6 permits tayammum with clean earth.',
                'section': 'Cleanliness and intention',
                'difficulty': 'medium',
            },
            {
                'text': 'You are unsure whether you passed wind. What do you do?',
                'options': ['Continue; doubt does not break wudu',
                            'Repeat wudu immediately',
                            'Abandon the prayer',
                            'Ask the imam every time'],
                'correct_index': 0,
                'explanation': 'The principle is certainty, not anxiety (Bukhari 137).',
                'section': 'What breaks it',
                'difficulty': 'hard',
            },
            {
                'text': 'What does “cleanliness is half of faith” imply?',
                'options': ['Purity is part of worship, not a mere formality',
                            'Only the body matters',
                            'Wudu replaces prayer',
                            'Cleanliness is optional'],
                'correct_index': 0,
                'explanation': 'The hadith joins outward purity to the life of faith.',
                'section': 'Cleanliness and intention',
                'difficulty': 'hard',
            },
        ],
    },

    'Direction of prayer (qibla)': {
        'one_line': 'Why Muslims face Makkah, how the qibla changed, and what '
                    'to do when you cannot tell.',
        'objectives': [
            'Explain the command to face the Sacred Mosque (2:144).',
            'Describe the change of qibla from Jerusalem to Makkah.',
            'Determine the qibla in practice and handle uncertainty.',
            'Correct the idea that Allah is located in the Kaaba.',
        ],
        'hook': (
            "In a hotel room in an unfamiliar city, a small compass on the "
            "ceiling points toward a building most guests will never see. "
            "The qibla is one of the simplest acts of unity in the religion: "
            "millions of bodies, different languages and countries, all turned "
            "to the same point. But the point is not the object of worship. "
            "The Kaaba is a direction, not a deity."
        ),
        'beats': [
            ('The command', (
                "“We have certainly seen the turning of your face toward the "
                "heaven, and We will surely turn you to a qibla with which you "
                "will be pleased. So turn your face toward al-Masjid "
                "al-Haram. And wherever you are, turn your faces toward it” "
                "(2:144). The command is universal: not only the people of "
                "Makkah, but every Muslim in every place.\\n\\n"
                "The Kaaba is the house built by Ibrahim and Ismail as a place "
                "of worship of the one God (2:125–127). It is not a statue and "
                "not a dwelling for Allah. The Qur'an says, “To Allah belong "
                "the east and the west; wherever you turn, there is the face "
                "of Allah” (2:115). The direction unites the community; it "
                "does not contain the One they call."
            )),
            ('The change', (
                "In Madinah the Prophet ﷺ prayed toward Jerusalem for sixteen "
                "or seventeen months (Sahih al-Bukhari 40). The change to "
                "Makkah was a test: “And We did not make the qibla you were on "
                "except that We might make evident who follows the Messenger "
                "from who turns back” (2:143). Some people left; most "
                "submitted. The episode teaches that the community is defined "
                "by obedience, not by the direction of a wall.\\n\\n"
                "The change also marked the emergence of the Muslim community "
                "as a distinct people with its own centre. Jerusalem remains "
                "holy to Muslims, the first qibla and the site of the Prophet's "
                "ﷺ night journey. Facing Makkah does not erase that history; "
                "it fulfils it."
            )),
            ('Finding it', (
                "In a mosque, the mihrab marks the direction. At home, a "
                "compass or a prayer app is enough. If you are travelling and "
                "cannot determine the qibla, pray toward the best estimate; "
                "the verse “wherever you turn, there is the face of Allah” "
                "(2:115) is a mercy for the one who cannot know. If you later "
                "discover you were wrong, you do not repeat the prayer.\\n\\n"
                "Do not turn the qibla into a source of anxiety. A few degrees "
                "of error in a hotel room is not a crisis. The scholars "
                "distinguish between the one who can verify and the one who "
                "cannot; the religion does not burden a person beyond "
                "capacity. Face the best direction you can, and pray."
            )),
            ('The Kaaba is not God', (
                "The qibla is a test of worship, not a map of divinity. The "
                "Qur'an calls the Kaaba “the first house established for the "
                "people” (3:96) and commands its veneration as a sign. But "
                "nothing in the religion asks a Muslim to pray *to* the "
                "building. The heart faces Allah; the body faces a point. The "
                "distinction is the difference between a symbol and an idol.\\n\\n"
                "This is why the qibla has always been a unifier rather than a "
                "talisman. A traveller who cannot find the direction is still "
                "praying to the same Lord as the congregation in Makkah. The "
                "compass is a tool; the intention is the worship."
            )),
        ],
        'text': (
            'فَوَلِّ وَجْهَكَ شَطْرَ الْمَسْجِدِ الْحَرَامِ ۚ وَحَيْثُ مَا '
            'كُنتُمْ فَوَلُّوا وُجُوهَكُمْ شَطْرَهُ',
            'So turn your face toward al-Masjid al-Haram. And wherever you '
            'are, turn your faces toward it.',
            '2:144',
            "The command is addressed to the whole community in every place. "
            "The qibla is a shared orientation, not a local custom."
        ),
        'hadith': (
            'The Prophet ﷺ prayed toward Bait al-Maqdis for sixteen or '
            'seventeen months before the qibla was changed to the Kaaba.',
            'Sahih al-Bukhari 40',
            'H — sahih',
        ),
        'turn': (
            "Find the qibla in the room where you usually pray and mark it "
            "with a small sticker or a line on the floor. Pray there for a "
            "week without checking your phone. At the end of the week, notice "
            "whether the direction became part of your muscle memory."
        ),
        'slip': (
            "**“Muslims worship the Kaaba.”** The qibla is a direction of "
            "prayer, not an object of worship. The Qur'an commands facing the "
            "Sacred Mosque and also says that wherever you turn, there is the "
            "face of Allah. The building is a house of worship and a sign of "
            "unity; the heart's devotion belongs to Allah alone."
        ),
        'practice': (
            "Learn one method for finding the qibla without a phone: the "
            "mosque's mihrab, a compass, or the sun's path. On your next "
            "journey, find the direction before the prayer time, not during "
            "it. If you are uncertain, pray toward your best estimate and do "
            "not repeat."
        ),
        'recap': [
            'The qibla is the direction of the Sacred Mosque in Makkah.',
            'The change from Jerusalem to Makkah was a test of obedience.',
            'A mosque’s mihrab, a compass or an app can indicate the direction.',
            'Uncertainty is met with the best estimate, not anxiety.',
            'The Kaaba is a house of worship, not a dwelling of God.',
        ],
        'check': [
            ('What is the qibla, and why does it matter?',
             'The direction of the Kaaba in Makkah; it unites the community '
             'in prayer and is a condition for the able.'),
            ('Toward which city did the Prophet ﷺ pray before the change?',
             'Jerusalem (Bait al-Maqdis), for sixteen or seventeen months.'),
            ('What should a traveller do if the qibla cannot be determined?',
             'Pray toward the best estimate; the prayer is valid and is not '
             'repeated if the direction was wrong.'),
        ],
        'key_terms': [
            ('Qibla', 'The direction of the Kaaba in Makkah.'),
            ('Kaaba', 'The house of worship in Makkah, first established for humanity.'),
            ('Mihrab', 'The niche in a mosque indicating the qibla.'),
            ('Bait al-Maqdis', 'Jerusalem, the first qibla.'),
        ],
        'sources': [
            {'citation': 'Qur’an 2:144', 'kind': 'quran', 'grade': 'quran',
             'note': 'The command to face the Sacred Mosque.'},
            {'citation': 'Qur’an 2:115', 'kind': 'quran', 'grade': 'quran',
             'note': 'Wherever you turn, there is the face of Allah.'},
            {'citation': 'Qur’an 2:125–127', 'kind': 'quran', 'grade': 'quran',
             'note': 'Ibrahim and Ismail build the Kaaba.'},
            {'citation': 'Sahih al-Bukhari 40', 'kind': 'hadith', 'grade': 'sahih',
             'note': 'Praying toward Jerusalem before the change.'},
        ],
        'quiz': [
            {
                'text': 'The qibla is…',
                'options': ['the direction of the Kaaba in Makkah',
                            'the Kaaba itself as an object of worship',
                            'Jerusalem for all Muslims',
                            'the east'],
                'correct_index': 0,
                'explanation': 'It is a direction of prayer, not the object of worship.',
                'section': 'The command',
                'difficulty': 'easy',
            },
            {
                'text': 'Before the change, the Prophet ﷺ prayed toward…',
                'options': ['Jerusalem', 'Makkah', 'Madinah', 'the sunrise'],
                'correct_index': 0,
                'explanation': 'He prayed toward Bait al-Maqdis for sixteen or seventeen months.',
                'section': 'The change',
                'difficulty': 'easy',
            },
            {
                'text': 'Why was the change of qibla a test?',
                'options': ['It revealed who followed the Messenger and who turned back',
                            'It made prayer longer',
                            'It changed the number of rak’ahs',
                            'It moved the mosque'],
                'correct_index': 0,
                'explanation': '2:143 states the purpose plainly.',
                'section': 'The change',
                'difficulty': 'medium',
            },
            {
                'text': 'A traveller cannot determine the qibla. What should they do?',
                'options': ['Pray toward the best estimate', 'Skip the prayer',
                            'Pray only after returning home', 'Face any direction and repeat later'],
                'correct_index': 0,
                'explanation': 'The religion does not burden beyond capacity; the best estimate is accepted.',
                'section': 'Finding it',
                'difficulty': 'medium',
            },
            {
                'text': 'Which statement about the Kaaba is correct?',
                'options': ['It is a house of worship and a sign of unity',
                            'It contains Allah',
                            'It is worshipped',
                            'It is the only place prayer is accepted'],
                'correct_index': 0,
                'explanation': 'The Kaaba is a direction and a house of worship, not a deity.',
                'section': 'The Kaaba is not God',
                'difficulty': 'hard',
            },
            {
                'text': 'What is the mihrab?',
                'options': ['The niche indicating the qibla', 'The pulpit',
                            'The minaret', 'The ablution area'],
                'correct_index': 0,
                'explanation': 'The mihrab marks the direction of prayer in a mosque.',
                'section': 'Finding it',
                'difficulty': 'medium',
            },
        ],
    },
}
