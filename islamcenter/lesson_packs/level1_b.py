"""Level 1 lesson packs, part B (lessons 9-13).

Calendar, mosque, greeting, pillars and creed. Each pack is written for its
own lesson: its own opening, beats, misconception, practice, self-check,
key terms, sources and six quiz items.
"""

PACKS = {

    'The Hijri calendar': {
        'one_line': 'Why the Muslim calendar is lunar, why it starts with a '
                    'migration, and how its months shape worship.',
        'objectives': [
            'Explain why the Hijri year is lunar and how a month begins.',
            'Name the event that starts the calendar and why it was chosen.',
            'Identify the four sacred months and the acts that fall in them.',
            'Use the Hijri date alongside the Gregorian one without confusion.',
        ],
        'hook': (
            "A family in Kano checks the sky, a family in Istanbul checks a "
            "printed timetable, and a family in London checks a website. All "
            "three may begin Ramadan on different mornings and all three will "
            "be sincere. The calendar is not a minor technicality: it decides "
            "the month of fasting, the days of Hajj and the date of both Eids. "
            "This lesson explains what the calendar is, where it came from, "
            "and why good Muslims can disagree about a crescent."
        ),
        'beats': [
            ('A lunar year, not a solar one', (
                "The Islamic calendar has twelve lunar months. A lunar month "
                "is the time between two new moons: twenty-nine or thirty "
                "days. Twelve such months make a year of about 354 days, "
                "eleven days shorter than the solar year. The Qur'an states "
                "the principle: “Indeed, the number of months with Allah is "
                "twelve months in the register of Allah from the day He "
                "created the heavens and the earth” (9:36).\n\n"
                "The month begins with the sighting of the new crescent "
                "*hilal*. The Qur'an calls the crescents “measurements of time "
                "for the people and for Hajj” (2:189). The Prophet ﷺ made the "
                "practical rule simple: “We are an unlettered people; we do "
                "not write and we do not calculate. The month is like this and "
                "this” — meaning twenty-nine or thirty days (Sahih al-Bukhari "
                "1913).\n\n"
                "Because the year is shorter, Ramadan moves through the "
                "seasons. A generation will fast in winter and in summer. "
                "That is a feature, not a fault: the obligation is distributed "
                "across the year rather than fixed to a season."
            )),
            ('Why the calendar starts with a migration', (
                "The Hijri year begins in 622 CE, the year the Prophet ﷺ and "
                "the Muslims moved from Makkah to Madinah. It does not begin "
                "with his birth, the first revelation, or the conquest of "
                "Makkah. The second caliph, Umar ibn al-Khattab, chose the "
                "migration when the growing state needed one dating system "
                "for letters, contracts and treaties.\n\n"
                "The choice is theological as well as administrative. The "
                "migration marks the moment the community stopped being a "
                "persecuted group inside a hostile city and became a society "
                "responsible for worship, law, defence and relations with "
                "neighbours. The Prophet's birth is honoured, but the Hijra is "
                "where the *ummah* becomes visible in history.\n\n"
                "So when a Muslim writes 1448 AH, the letters stand for "
                "*anno hegirae*, “in the year of the migration”. The date is "
                "a reminder that faith is not only an interior feeling; it "
                "builds a community with institutions and obligations."
            )),
            ('The four sacred months', (
                "Four months are *ḥurum*, sacred: Dhu al-Qa'dah, Dhu "
                "al-Hijjah, Muharram and Rajab. The Qur'an names them in 9:36 "
                "and forbids wronging oneself during them. In the pre-Islamic "
                "Arabian order they were months in which fighting was "
                "suspended so that pilgrimage and trade could proceed safely. "
                "Islam kept the sanctity of the months and raised the standard "
                "of conduct inside them.\n\n"
                "The worship calendar clusters around them. Ramadan, the ninth "
                "month, is the month of fasting. Dhu al-Hijjah contains Hajj "
                "and Eid al-Adha. Muharram contains the day of Ashura, which "
                "the Prophet ﷺ fasted and encouraged others to fast (Sahih "
                "al-Bukhari 2000). Rajab is one of the months in which some "
                "companions increased voluntary fasts, though the reports "
                "about its special nights are not all reliable.\n\n"
                "The practical rule: know the month you are in, know the "
                "worship attached to it, and do not treat every local custom "
                "as if it were revelation."
            )),
            ('Sighting, calculation and disagreement', (
                "The classical rule is local sighting of the crescent, with "
                "the testimony of trustworthy witnesses. In the modern world "
                "Muslim communities differ: some follow a global sighting, "
                "some follow the sighting of their own country, some use "
                "astronomical calculation to determine when a crescent is "
                "possible. These are methods of applying the same command, not "
                "rival religions.\n\n"
                "Two mistakes are common. The first is to mock another "
                "community for starting a day later or earlier; the Prophet ﷺ "
                "forbade splitting the community over a technical judgement. "
                "The second is to treat calculation as forbidden in itself; "
                "several classical jurists accepted it, and the debate is "
                "about reliability, not unbelief.\n\n"
                "For a learner, the safest practice is to follow your local "
                "mosque or a scholar you trust, keep the fast you have "
                "started, and do not turn the crescent into a sectarian "
                "badge. The calendar serves worship; worship is not a "
                "competition between calendars."
            )),
        ],
        'text': (
            'إِنَّ عِدَّةَ ٱلشُّهُورِ عِندَ ٱللَّهِ ٱثۡنَا عَشَرَ شَهۡرٗا فِي كِتَٰبِ ٱللَّهِ يَوۡمَ خَلَقَ ٱلسَّمَٰوَٰتِ وَٱلۡأَرۡضَ مِنۡهَآ أَرۡبَعَةٌ حُرُمٞ',
            'Indeed, the number of months with Allah is twelve months in the '
            'register of Allah from the day He created the heavens and the '
            'earth; of these, four are sacred.',
            '9:36',
            "The verse grounds the calendar in creation itself, not in Arab "
            "custom. The four sacred months are named in the same verse, and "
            "the command that follows is not to wrong oneself during them."
        ),
        'hadith': (
            'We are an unlettered people; we do not write and we do not '
            'calculate. The month is like this and this — meaning twenty-nine '
            'or thirty days.',
            'Sahih al-Bukhari 1913',
            'H — sahih',
        ),
        'turn': (
            "Find the Hijri date for today and write it beside the Gregorian "
            "date in your notebook. Then mark the next Ramadan and both Eids. "
            "For one month, add the Hijri date to every dated page you write. "
            "A calendar becomes real when it is used, not when it is admired."
        ),
        'slip': (
            "**“The Hijri calendar is just the Gregorian calendar with "
            "different month names.”** It is not. The months are lunar, the "
            "year is shorter, and the dates move through the seasons. That is "
            "why Ramadan can fall in December one year and in June a decade "
            "later. Treating the two calendars as interchangeable leads "
            "people to fast the wrong days and to miss the fixed days of Hajj."
        ),
        'practice': (
            "For the next month, write the Hijri date at the top of your "
            "daily page and note one act of worship attached to that month. "
            "At the end, you should be able to say which month you are in and "
            "what it asks of you without checking a website."
        ),
        'recap': [
            'Twelve lunar months; a month begins with the crescent.',
            'A lunar year is about 354 days, so Ramadan moves through the seasons.',
            'The calendar starts with the Hijra to Madinah in 622 CE.',
            'The four sacred months are Dhu al-Qa’dah, Dhu al-Hijjah, Muharram and Rajab.',
            'Local sighting, global sighting and calculation are methods, not religions.',
        ],
        'check': [
            ('How long is a lunar month, and how does it begin?',
             'Twenty-nine or thirty days; it begins with the sighting of the '
             'new crescent (hilal).'),
            ('Why did Umar begin the calendar with the Hijra rather than the '
             'Prophet’s birth?',
             'The Hijra is when the community became a society with law, '
             'worship and neighbours; it is the public beginning of the ummah.'),
            ('Name the four sacred months.',
             'Dhu al-Qa’dah, Dhu al-Hijjah, Muharram and Rajab.'),
        ],
        'key_terms': [
            ('Hijri', 'The lunar calendar that begins with the migration to Madinah in 622 CE.'),
            ('Hilal', 'The new crescent that marks the beginning of a lunar month.'),
            ('Ḥurum', 'The four sacred months in which wrongdoing is especially serious.'),
            ('Ummah', 'The community of believers, understood as one body across places and generations.'),
        ],
        'sources': [
            {'citation': 'Qur’an 9:36', 'kind': 'quran', 'grade': 'quran',
             'note': 'Twelve months and four sacred months.'},
            {'citation': 'Qur’an 2:189', 'kind': 'quran', 'grade': 'quran',
             'note': 'The crescents as measurements of time.'},
            {'citation': 'Sahih al-Bukhari 1913', 'kind': 'hadith',
             'grade': 'sahih', 'note': 'The month is twenty-nine or thirty days.'},
            {'citation': 'Sahih al-Bukhari 2000', 'kind': 'hadith',
             'grade': 'sahih', 'note': 'Fasting the day of Ashura.'},
        ],
        'quiz': [
            {
                'text': 'How many months are in the Hijri year?',
                'options': ['Ten', 'Twelve', 'Thirteen', 'Four'],
                'correct_index': 1,
                'explanation': 'Qur’an 9:36 states that the number of months '
                               'with Allah is twelve.',
                'section': 'A lunar year, not a solar one',
                'difficulty': 'easy',
            },
            {
                'text': 'The Hijri calendar begins with…',
                'options': ['the birth of the Prophet ﷺ',
                            'the first revelation',
                            'the migration to Madinah',
                            'the conquest of Makkah'],
                'correct_index': 2,
                'explanation': 'The year 622 CE, the Hijra, was chosen by '
                               'Umar as the public start of the community.',
                'section': 'Why the calendar starts with a migration',
                'difficulty': 'easy',
            },
            {
                'text': 'Which of these is one of the four sacred months?',
                'options': ['Ramadan', 'Shawwal', 'Muharram', 'Safar'],
                'correct_index': 2,
                'explanation': 'The four are Dhu al-Qa’dah, Dhu al-Hijjah, '
                               'Muharram and Rajab.',
                'section': 'The four sacred months',
                'difficulty': 'medium',
            },
            {
                'text': 'Why does Ramadan move through the seasons?',
                'options': ['Because the lunar year is shorter than the solar year',
                            'Because the months are decided by vote',
                            'Because Ramadan is a solar month',
                            'Because the calendar was reset in 622'],
                'correct_index': 0,
                'explanation': 'A lunar year is about eleven days shorter, so '
                               'the same month arrives earlier each solar year.',
                'section': 'A lunar year, not a solar one',
                'difficulty': 'medium',
            },
            {
                'text': 'A community begins Ramadan a day after another. What '
                        'is the best response?',
                'options': ['Declare the other community outside Islam',
                            'Follow your local mosque and avoid sectarian mockery',
                            'Fast both beginnings and both endings',
                            'Ignore Ramadan until everyone agrees'],
                'correct_index': 1,
                'explanation': 'The methods differ but the command is shared; '
                               'the Prophet ﷺ warned against splitting the '
                               'community over such judgements.',
                'section': 'Sighting, calculation and disagreement',
                'difficulty': 'hard',
            },
            {
                'text': 'Which statement about the Hijri calendar is false?',
                'options': ['It is lunar',
                            'It has twelve months',
                            'Its months always fall in the same season',
                            'It begins in 622 CE'],
                'correct_index': 2,
                'explanation': 'Because it is lunar, its months shift through '
                               'the solar seasons.',
                'section': 'A lunar year, not a solar one',
                'difficulty': 'medium',
            },
        ],
    },

    'Mosque etiquette': {
        'one_line': 'What a mosque is for, how to enter it, and the small '
                    'manners that keep it a place of worship.',
        'objectives': [
            'Explain the purpose of a mosque from the Qur’an and Sunnah.',
            'Enter, pray and leave with the basic etiquettes.',
            'Avoid the common distractions that spoil a congregation.',
            'Treat children, visitors and people of other faiths with the '
            'Prophet’s ﷺ balance.',
        ],
        'hook': (
            "The first thing most visitors notice is the shoes. The second is "
            "the silence. A mosque is not a museum, a social club or a "
            "concert hall, though it may host all three in a fitting way. It "
            "is a house built for one purpose: the remembrance and worship of "
            "Allah. Everything else — the carpet, the minaret, the notice "
            "board — serves that purpose or should get out of its way."
        ),
        'beats': [
            ('A house for worship, not a hideout', (
                "The Qur'an says, “The mosques are for Allah, so do not invoke "
                "anyone along with Allah” (72:18). It also praises those who "
                "maintain them: “Only those who believe in Allah and the Last "
                "Day, establish prayer, give zakat and fear none but Allah "
                "will maintain the mosques of Allah” (9:18).\n\n"
                "Maintaining a mosque is not only cleaning it. It is keeping "
                "it a place where prayer is established, where the Qur'an is "
                "taught, where the poor can find help, and where the community "
                "can settle its differences without gossip. The Prophet ﷺ "
                "built the first mosque in Madinah as a courtyard that served "
                "as prayer hall, school and meeting place. The building was "
                "simple; the purpose was not."
            )),
            ('Entering with the right foot — and the right intention', (
                "The common etiquettes are short. Remove your shoes at the "
                "designated place. Enter with the right foot and the duʿā' "
                "recorded from the Prophet ﷺ: “O Allah, open for me the gates "
                "of Your mercy” (Sahih Muslim 713). Greet those already "
                "present. Pray two rak'ahs before sitting if the congregation "
                "is not already in obligatory prayer. Sit quietly and avoid "
                "stepping over people.\n\n"
                "Dress modestly and cleanly. The Qur'an commands adornment at "
                "the mosque: “O children of Adam, take your adornment at every "
                "mosque, and eat and drink but be not excessive” (7:31). This "
                "is not a demand for expensive clothes; it is a demand for "
                "cleanliness and respect for the place."
            )),
            ('The things that break a congregation', (
                "The Prophet ﷺ gave a practical rule about food: “Whoever has "
                "eaten garlic or onion should keep away from our mosque” "
                "(Sahih al-Bukhari 855). The point is not the vegetable but "
                "the harm to neighbours in worship. The same principle covers "
                "a phone that rings during prayer, a loud conversation at the "
                "back, or a child left to run through the rows.\n\n"
                "He also warned against walking directly in front of a person "
                "who is praying (Sahih al-Bukhari 510). A worshipper is "
                "standing before Allah; crossing that space is a distraction. "
                "If you must pass, wait or use a gap. These are not petty "
                "rules. They protect the attention of the whole congregation, "
                "which is the one thing a mosque cannot function without."
            )),
            ('Children, women and visitors', (
                "The Prophet ﷺ brought his grandchildren into the mosque and "
                "let them climb on his back while he prostrated (Sahih "
                "al-Bukhari 516). He shortened a prayer because a child was "
                "crying (Sahih al-Bukhari 707). The mosque is not an adults-only "
                "building, and a community that drives children out will have "
                "no next generation.\n\n"
                "Women have the same right to attend; the Prophet ﷺ said, “Do "
                "not prevent the female servants of Allah from the mosques of "
                "Allah” (Sahih Muslim 442). Spaces may be arranged differently "
                "in different buildings, but access is not a favour. Visitors "
                "of other faiths may be received with courtesy; the Prophet ﷺ "
                "received a Christian delegation in his mosque in Madinah.\n\n"
                "The balance is simple: welcome people, protect the prayer, "
                "and do not make the house of Allah feel like a private club."
            )),
        ],
        'text': (
            'يَٰبَنِيٓ ءَادَمَ خُذُواْ زِينَتَكُمۡ عِندَ كُلِّ مَسۡجِدٖ وَكُلُواْ وَٱشۡرَبُواْ وَلَا تُسۡرِفُوٓاْ',
            'O children of Adam, take your adornment at every mosque, and eat '
            'and drink, but be not excessive.',
            '7:31',
            "The verse joins cleanliness and moderation. Adornment at the "
            "mosque is about respect, not luxury; excess is condemned in the "
            "same sentence."
        ),
        'hadith': (
            'Whoever has eaten garlic or onion should keep away from our '
            'mosque.',
            'Sahih al-Bukhari 855',
            'H — sahih',
        ),
        'turn': (
            "On your next visit, arrive five minutes early. Do three things "
            "deliberately: enter with the right foot and the duʿā', pray two "
            "rak'ahs, and greet at least one person you do not know. Then "
            "notice one thing in the building that could be improved for "
            "worshippers and mention it to the caretaker."
        ),
        'slip': (
            "**“The mosque is only for prayer, so children and conversations "
            "should be banned.”** The Sunnah shows a mosque that welcomed "
            "children and received delegations. What is banned is *harm*: "
            "noise that ruins prayer, filth, trade that distracts, or "
            "political wrangling that replaces worship. Banning every child "
            "solves the wrong problem and empties the building in a "
            "generation."
        ),
        'practice': (
            "Make a small checklist for your mosque visits: shoes, phone "
            "silent, two rak'ahs, greeting, quiet. Keep it in your phone for "
            "two weeks; after that the habits should run without the list."
        ),
        'recap': [
            'Mosques are for Allah alone (72:18).',
            'Maintaining them means worship, teaching and service, not just cleaning.',
            "Enter with the right foot, greet, and pray two rak'ahs.",
            'Do not harm the congregation with smell, noise or distraction.',
            'Children and women have a place in the mosque; welcome them.',
        ],
        'check': [
            ('Which verse says the mosques are for Allah?',
             'Qur’an 72:18: “The mosques are for Allah, so do not invoke '
             'anyone along with Allah.”'),
            ('What is the point of the hadith about garlic and onion?',
             'It protects the congregation from harm and distraction; the '
             'principle applies to anything that spoils worship for others.'),
            ('How did the Prophet ﷺ treat children in the mosque?',
             'He let them climb on him, shortened prayer when a child cried, '
             'and was gentle with them.'),
        ],
        'key_terms': [
            ('Masjid', 'A place of prostration; the Arabic word for a mosque.'),
            ('Jamaʿah', 'The congregation gathered for prayer.'),
            ('Duʿā’ al-dukhūl', 'The supplication said when entering a mosque.'),
            ('Adab', 'Manners and propriety; the outward form of respect.'),
        ],
        'sources': [
            {'citation': 'Qur’an 72:18', 'kind': 'quran', 'grade': 'quran',
             'note': 'Mosques are for Allah alone.'},
            {'citation': 'Qur’an 9:18', 'kind': 'quran', 'grade': 'quran',
             'note': 'Who truly maintains a mosque.'},
            {'citation': 'Sahih al-Bukhari 855', 'kind': 'hadith',
             'grade': 'sahih', 'note': 'Garlic and onion before the mosque.'},
            {'citation': 'Sahih Muslim 713', 'kind': 'hadith',
             'grade': 'sahih', 'note': 'The supplication for entering.'},
        ],
        'quiz': [
            {
                'text': 'Qur’an 72:18 says the mosques are for…',
                'options': ['the community elders', 'Allah alone',
                            'the poor only', 'the government'],
                'correct_index': 1,
                'explanation': 'Worship in the mosque is directed to Allah '
                               'alone, without partners.',
                'section': 'A house for worship, not a hideout',
                'difficulty': 'easy',
            },
            {
                'text': 'Which foot is used to enter the mosque?',
                'options': ['Left', 'Right', 'Either', 'Neither'],
                'correct_index': 1,
                'explanation': 'The Sunnah is to enter with the right foot and '
                               'the duʿā’ for entering.',
                'section': 'Entering with the right foot — and the right intention',
                'difficulty': 'easy',
            },
            {
                'text': 'The hadith about garlic and onion teaches…',
                'options': ['that they are haram',
                            'that worshippers should not harm the congregation',
                            'that they must be eaten before prayer',
                            'that only children may eat them'],
                'correct_index': 1,
                'explanation': 'The ruling is about the smell disturbing '
                               'others, not the food being forbidden.',
                'section': 'The things that break a congregation',
                'difficulty': 'medium',
            },
            {
                'text': 'How did the Prophet ﷺ respond to children in the mosque?',
                'options': ['He had them removed',
                            'He was gentle and shortened prayer for them',
                            'He ignored them completely',
                            'He allowed them only at Eid'],
                'correct_index': 1,
                'explanation': 'He let them climb on him and shortened prayer '
                               'when a child cried.',
                'section': 'Children, women and visitors',
                'difficulty': 'medium',
            },
            {
                'text': 'Walking directly in front of someone praying is…',
                'options': ['allowed if you are in a hurry',
                            'discouraged because it distracts the worshipper',
                            'required to reach the exit',
                            'only wrong for men'],
                'correct_index': 1,
                'explanation': 'The Prophet ﷺ warned against it; the worshipper '
                               'is standing before Allah.',
                'section': 'The things that break a congregation',
                'difficulty': 'medium',
            },
            {
                'text': 'Which attitude best matches the lesson?',
                'options': ['Keep the mosque silent and empty of children',
                            'Welcome people while protecting the prayer',
                            'Allow trade and politics in every corner',
                            'Reserve the mosque for one ethnic group'],
                'correct_index': 1,
                'explanation': 'The balance is welcome plus protection of '
                               'worship, following the Prophet’s ﷺ example.',
                'section': 'Children, women and visitors',
                'difficulty': 'hard',
            },
        ],
    },

    'Greetings and manners': {
        'one_line': 'The meaning of salam, who greets whom, and how small '
                    'manners build a community.',
        'objectives': [
            'Translate the greeting and explain why it is a prayer, not a slogan.',
            'Use the Sunnah order of greeting and return a greeting properly.',
            'Apply three everyday manners from the Prophet’s ﷺ example.',
            'Distinguish cultural custom from religious obligation.',
        ],
        'hook': (
            "A greeting is the smallest unit of community. It costs two "
            "seconds, requires no money, and tells another person that they "
            "are not invisible. The Prophet ﷺ made it a condition of faith in "
            "practice: “You will not enter Paradise until you believe, and you "
            "will not believe until you love one another. Shall I tell you of "
            "something that, if you do it, will make you love one another? "
            "Spread the greeting of peace among yourselves” (Sahih Muslim 54)."
        ),
        'beats': [
            ('What the words actually say', (
                "*Al-salamu ʿalaykum* means “peace be upon you”. The fuller "
                "form adds “and the mercy of Allah and His blessings”. It is "
                "not “hello” with a religious costume; it is a short prayer "
                "that the other person be safe, whole and inside mercy. The "
                "reply, *wa ʿalaykum al-salam*, returns the prayer and adds "
                "the conjunction *wa*, so the reply is at least equal.\n\n"
                "The Qur'an commands the exchange: “When you are greeted with "
                "a greeting, greet with better than it, or return it. Indeed "
                "Allah is over all things an Accountant” (4:86). The verse "
                "makes the return a right, not a favour. It also makes the "
                "better greeting a virtue: you may add mercy and blessings "
                "even if the other person only said the minimum."
            )),
            ('Who greets whom', (
                "The Sunnah gives a practical order. The rider greets the "
                "walker, the walker greets the one sitting, the smaller group "
                "greets the larger, and the younger greets the older (Sahih "
                "al-Bukhari 6231–6232). The point is not rank; it is "
                "initiative. Those with more mobility or fewer "
                "responsibilities can begin, so no one waits for the other.\n\n"
                "A person entering a house should greet its people. The Qur'an "
                "says, “When you enter houses, give greetings of peace upon "
                "each other — a greeting from Allah, blessed and good” "
                "(24:61). If no one is home, the greeting is still said; the "
                "angels are present. Greeting a sleeping household quietly is "
                "better than waking them to be polite."
            )),
            ('Manners beyond the words', (
                "The Prophet ﷺ tied the greeting to a whole grammar of "
                "conduct. “The Muslim is the one from whose tongue and hand "
                "the Muslims are safe” (Sahih al-Bukhari 10). “Whoever believes "
                "in Allah and the Last Day, let him not harm his neighbour” "
                "(Sahih al-Bukhari 6018). “None of you truly believes until he "
                "loves for his brother what he loves for himself” (Sahih "
                "al-Bukhari 13).\n\n"
                "Three everyday applications follow. **Smile**: the Prophet ﷺ "
                "called a smile charity (Sunan al-Tirmidhi 1956, graded "
                "hasan). **Listen**: interrupting is a small theft of "
                "attention. **Do not mock**: the Qur'an forbids a group "
                "laughing at another group and forbids calling people by "
                "offensive nicknames (49:11). A community is built out of "
                "these unglamorous habits far more than out of speeches.\n\n"
                "Cultural customs — a handshake, a bow, a title, a gift — are "
                "allowed when they show respect and do not imply worship or "
                "sin. The religion does not require one global greeting style; "
                "it requires one global standard of dignity."
            )),
            ('The limits of politeness', (
                "Manners are not the same as agreement. You can greet a person "
                "whose beliefs you reject and still be just to them. You can "
                "decline a handshake with a person of the opposite sex if your "
                "school holds that position, and do so with a smile and a "
                "respectful explanation rather than a lecture. You can refuse "
                "to join an act of worship that belongs to another faith while "
                "still welcoming the person who invited you.\n\n"
                "The Prophet ﷺ greeted people regardless of status and "
                "accepted invitations from non-Muslims. He also refused to "
                "compromise on worship. The two behaviours are not in "
                "tension; one addresses the person, the other addresses the "
                "act."
            )),
        ],
        'text': (
            'وَإِذَا حُيِّيتُم بِتَحِيَّةٖ فَحَيُّواْ بِأَحۡسَنَ مِنۡهَآ أَوۡ رُدُّوهَآ',
            'And when you are greeted with a greeting, greet with better than '
            'it or return it.',
            '4:86',
            "The verse gives a minimum (return it) and a virtue (make it "
            "better). It turns every greeting into a small moral choice."
        ),
        'hadith': (
            'You will not enter Paradise until you believe, and you will not '
            'believe until you love one another. Shall I tell you of something '
            'that, if you do it, will make you love one another? Spread the '
            'greeting of peace among yourselves.',
            'Sahih Muslim 54',
            'H — sahih',
        ),
        'turn': (
            "Greet five people you would normally walk past this week: a "
            "neighbour of another faith, a cleaner, a younger student, an "
            "older relative, and someone who has annoyed you. Say the full "
            "greeting and pause long enough to hear the reply. This is not a "
            "social experiment; it is worship with a doorway."
        ),
        'slip': (
            "**“The greeting is just culture; the religious part is prayer.”** "
            "The Qur'an commands it, the Prophet ﷺ made it a sign of faith, "
            "and the return of it is a right. It is certainly culture too — "
            "every language has its own warmth — but a Muslim does not treat "
            "a revealed command as optional etiquette."
        ),
        'practice': (
            "For one week, be the first to greet in every room you enter. "
            "Note which greetings produced a real conversation. At the end of "
            "the week, choose one person you want to know better and invite "
            "them for tea or a meal."
        ),
        'recap': [
            'Salam is a prayer for peace, mercy and blessing.',
            '4:86 requires returning a greeting and encourages a better one.',
            'The rider, walker, smaller group and younger person initiate.',
            'Smile, listen and avoid mockery; these are the manners beneath the words.',
            'Politeness toward a person is not agreement with their creed.',
        ],
        'check': [
            ('What does *al-salamu ʿalaykum* mean?',
             '“Peace be upon you” — a prayer for safety, wholeness and mercy.'),
            ('What does 4:86 require when someone greets you?',
             'Return the greeting, or respond with something better.'),
            ('Name two manners the Prophet ﷺ tied to faith.',
             'Not harming a neighbour, and loving for your brother what you '
             'love for yourself (Bukhari 6018, 13).'),
        ],
        'key_terms': [
            ('Salam', 'Peace; the greeting “al-salamu ʿalaykum” is a prayer for it.'),
            ('Taḥiyyah', 'A greeting or salutation.'),
            ('Adab', 'Manners and proper conduct.'),
            ('Ummah', 'The community of believers.'),
        ],
        'sources': [
            {'citation': 'Qur’an 4:86', 'kind': 'quran', 'grade': 'quran',
             'note': 'Return a greeting or improve it.'},
            {'citation': 'Qur’an 24:61', 'kind': 'quran', 'grade': 'quran',
             'note': 'Greet when entering houses.'},
            {'citation': 'Sahih Muslim 54', 'kind': 'hadith', 'grade': 'sahih',
             'note': 'Spreading salam is tied to faith and love.'},
            {'citation': 'Sahih al-Bukhari 6231', 'kind': 'hadith',
             'grade': 'sahih', 'note': 'The order of who greets whom.'},
        ],
        'quiz': [
            {
                'text': 'The reply to *al-salamu ʿalaykum* is…',
                'options': ['wa ʿalaykum al-salam', 'ahlan wa sahlan',
                            'bismillah', 'alhamdulillah'],
                'correct_index': 0,
                'explanation': 'The reply returns the peace and adds “and upon '
                               'you” so it is at least equal.',
                'section': 'What the words actually say',
                'difficulty': 'easy',
            },
            {
                'text': 'According to the Sunnah, who greets first?',
                'options': ['The older person always',
                            'The rider, the walker and the smaller group',
                            'Only the host', 'Only the man'],
                'correct_index': 1,
                'explanation': 'The rider greets the walker, the walker the '
                               'sitting person, the smaller group the larger.',
                'section': 'Who greets whom',
                'difficulty': 'medium',
            },
            {
                'text': 'A smile is described in the hadith as…',
                'options': ['a distraction', 'charity', 'a sign of weakness',
                            'obligatory'],
                'correct_index': 1,
                'explanation': 'Sunan al-Tirmidhi 1956 grades it hasan: a smile '
                               'is charity.',
                'section': 'Manners beyond the words',
                'difficulty': 'easy',
            },
            {
                'text': 'Qur’an 49:11 forbids…',
                'options': ['greeting non-Muslims',
                            'mocking others and offensive nicknames',
                            'smiling at strangers',
                            'eating together'],
                'correct_index': 1,
                'explanation': 'The verse forbids one group laughing at '
                               'another and using insulting names.',
                'section': 'Manners beyond the words',
                'difficulty': 'medium',
            },
            {
                'text': 'Which statement is true?',
                'options': ['Manners require agreeing with everyone',
                            'You can be polite without accepting another creed',
                            'Greetings are only for Muslims',
                            'Returning a greeting is optional'],
                'correct_index': 1,
                'explanation': 'The Prophet ﷺ was courteous to people of other '
                               'faiths while remaining clear about worship.',
                'section': 'The limits of politeness',
                'difficulty': 'hard',
            },
            {
                'text': 'Why did the Prophet ﷺ call spreading salam a cause of love?',
                'options': ['Because it is a social custom',
                            'Because it breaks isolation and builds trust',
                            'Because it replaces prayer',
                            'Because it is only for Eid'],
                'correct_index': 1,
                'explanation': 'A small, repeated act of recognition softens '
                               'distance and builds community.',
                'section': 'Manners beyond the words',
                'difficulty': 'medium',
            },
        ],
    },

    'The five pillars': {
        'one_line': 'The five acts that structure a Muslim life, and what each '
                    'one is for.',
        'objectives': [
            'List the five pillars and the hadith that names them.',
            'Explain the purpose of each pillar, not only its form.',
            'State who is obligated and the main exemptions.',
            'See how the five work together as one structure.',
        ],
        'hook': (
            "The Prophet ﷺ did not describe Islam as a list of beliefs floating "
            "in the air. He described it as a building: “Islam is built upon "
            "five…” (Sahih al-Bukhari 8; Sahih Muslim 16). A building has "
            "foundations, walls and a roof, and removing one load-bearing part "
            "changes the structure. This lesson takes the five pillars one by "
            "one, but always asks the same question: what is this pillar "
            "holding up?"
        ),
        'beats': [
            ('The testimony: the door', (
                "The first pillar is the shahada: “There is no god but Allah, "
                "and Muhammad is the Messenger of Allah.” It is the door "
                "through which a person enters the religion and the "
                "orientation that keeps every other pillar honest. Without it, "
                "prayer is a physical exercise and charity is a social "
                "programme. With it, both become worship.\n\n"
                "The testimony is not a one-time password. It is renewed in "
                "every prayer, in every hardship and in every choice between "
                "what Allah commands and what a crowd prefers. The Qur'an "
                "calls the believers to “stand firm in justice, witnesses for "
                "Allah” (4:135), which is the testimony lived out in public."
            )),
            ('Prayer: the daily spine', (
                "The second pillar is *salah*: five daily prayers at fixed "
                "times. The Qur'an commands, “Maintain the prayers and the "
                "middle prayer, and stand before Allah devoutly obedient” "
                "(2:238). Prayer is not a request for information; it is a "
                "structured audience with the One who already knows. Its "
                "physical form — standing, bowing, prostrating, sitting — "
                "teaches the body that it is not the centre of the universe.\n\n"
                "Prayer is obligatory on every adult Muslim who is sane and "
                "has reached puberty. Menstruating women are excused from the "
                "prayer itself and do not make it up afterwards; this is a "
                "mercy, not a punishment. The sick pray according to their "
                "ability, sitting or lying down. The pillar is the "
                "connection, not the athletic performance."
            )),
            ('Zakat: the circulating right of the poor', (
                "The third pillar is *zakah*: an annual obligatory payment on "
                "wealth that has reached a minimum threshold (*nisab*) and "
                "been held for a lunar year. It is usually two and a half "
                "percent of savings and trade goods, with different rates for "
                "agricultural produce, livestock and minerals.\n\n"
                "The Qur'an names the eight categories who may receive it "
                "(9:60): the poor, the needy, those employed to collect it, "
                "those whose hearts are to be reconciled, the enslaved, the "
                "debtor, the cause of Allah, and the stranded traveller. "
                "Zakat is not charity from surplus; it is a right the poor "
                "hold over the wealth of the rich. The Prophet ﷺ said that "
                "charity does not decrease wealth (Sahih Muslim 2588), which "
                "is a statement about barakah, not about accounting."
            )),
            ('Fasting and Hajj: the yearly rhythms', (
                "The fourth pillar is *sawm*: fasting the month of Ramadan, "
                "from dawn to sunset, abstaining from food, drink and marital "
                "intimacy. The Qur'an states the purpose: “that you may become "
                "righteous” (2:183). Fasting is training in restraint, "
                "gratitude and solidarity with the hungry. It is obligatory on "
                "adults who are able; the ill, travellers, pregnant and "
                "breastfeeding women, and those in danger of harm are excused "
                "or given alternatives according to their situation.\n\n"
                "The fifth pillar is *Hajj*: the pilgrimage to Makkah once in a "
                "lifetime for those who are physically and financially able. "
                "The Qur'an commands it in 22:27 and 3:97. Hajj is the great "
                "leveller: the same cloth, the same circuit, the same "
                "standing place, no rank. It is also the most physical pillar, "
                "which is why ability is part of its condition."
            )),
        ],
        'text': (
            'وَأَقِيمُواْ ٱلصَّلَوٰةَ وَءَاتُواْ ٱلزَّكَوٰةَ وَٱرۡكَعُواْ مَعَ ٱلرَّٰكِعِينَ',
            'And establish prayer and give zakat and bow with those who bow.',
            '2:43',
            "The verse joins a personal act (prayer) to a social one (zakat) "
            "and then to congregation. The pillars are not private hobbies; "
            "they build a community."
        ),
        'hadith': (
            'Islam is built upon five: the testimony that there is no god but '
            'Allah and that Muhammad is the Messenger of Allah, the '
            'establishment of prayer, the payment of zakat, the fast of '
            'Ramadan, and the Hajj to the House.',
            'Sahih al-Bukhari 8; Sahih Muslim 16',
            'H — sahih',
        ),
        'turn': (
            "Draw a simple house with five labelled parts: door, spine, "
            "circulation, annual training, once-in-a-lifetime journey. Under "
            "each, write one sentence about what that pillar is holding up in "
            "your life. Then mark the weakest part and choose one repair for "
            "this week."
        ),
        'slip': (
            "**“The five pillars are the whole of Islam.”** They are the "
            "load-bearing structure, not the whole building. The Prophet ﷺ "
            "also taught that faith has seventy-odd branches (Sahih "
            "al-Bukhari 9), that removing harm from a road is charity, and "
            "that justice is worship. A person can perform all five and still "
            "be cruel at home. The pillars are the frame; character is the "
            "inhabited house."
        ),
        'practice': (
            "Choose the pillar you understand least and spend twenty minutes "
            "this week learning its conditions from a reliable beginner text. "
            "Do not add a new voluntary practice until you can explain the "
            "pillar you already have."
        ),
        'recap': [
            'The five pillars are shahada, prayer, zakat, fasting and Hajj.',
            'They are a structure, not a loose list.',
            'Prayer is the daily spine; zakat is the right of the poor.',
            'Fasting trains restraint; Hajj is the once-in-a-lifetime pilgrimage for the able.',
            'The pillars are the frame of a life, not the whole of it.',
        ],
        'check': [
            ('List the five pillars in order.',
             'Shahada, salah, zakat, sawm of Ramadan, Hajj.'),
            ('What is the nisab, and why does it matter for zakat?',
             'It is the minimum threshold of wealth; zakat becomes due only '
             'when wealth reaches it and a lunar year passes.'),
            ('Who is excused from fasting, and what do they do instead?',
             'The ill, travellers, pregnant and breastfeeding women and those '
             'in harm may be excused; they make up the days or pay fidyah '
             'according to their situation.'),
        ],
        'key_terms': [
            ('Shahada', 'The testimony of faith.'),
            ('Nisab', 'The minimum wealth threshold at which zakat becomes due.'),
            ('Sawm', 'Fasting, especially the fast of Ramadan.'),
            ('Hajj', 'The pilgrimage to Makkah, obligatory once for those able.'),
        ],
        'sources': [
            {'citation': 'Sahih al-Bukhari 8', 'kind': 'hadith', 'grade': 'sahih',
             'note': 'Islam is built upon five.'},
            {'citation': 'Qur’an 2:43', 'kind': 'quran', 'grade': 'quran',
             'note': 'Prayer, zakat and congregation.'},
            {'citation': 'Qur’an 9:60', 'kind': 'quran', 'grade': 'quran',
             'note': 'The eight categories for zakat.'},
            {'citation': 'Qur’an 2:183', 'kind': 'quran', 'grade': 'quran',
             'note': 'The purpose of fasting.'},
        ],
        'quiz': [
            {
                'text': 'Which hadith calls Islam a building on five?',
                'options': ['Sahih al-Bukhari 8', 'Sahih Muslim 8',
                            'Sahih al-Bukhari 6018', 'Qur’an 2:43'],
                'correct_index': 0,
                'explanation': 'Bukhari 8 and Muslim 16 use the building image.',
                'section': 'The testimony: the door',
                'difficulty': 'easy',
            },
            {
                'text': 'The annual obligatory charity on wealth is called…',
                'options': ['sadaqah', 'zakah', 'fidyah', 'khums'],
                'correct_index': 1,
                'explanation': 'Zakah is obligatory when wealth reaches the '
                               'nisab and a lunar year passes.',
                'section': 'Zakat: the circulating right of the poor',
                'difficulty': 'easy',
            },
            {
                'text': 'Who is excused from fasting?',
                'options': ['Anyone who dislikes it',
                            'The ill, travellers and those for whom it causes harm',
                            'Only children', 'Only the elderly'],
                'correct_index': 1,
                'explanation': 'The Qur’an and Sunnah excuse illness, travel '
                               'and harm, with make-up days or fidyah.',
                'section': 'Fasting and Hajj: the yearly rhythms',
                'difficulty': 'medium',
            },
            {
                'text': 'Hajj is obligatory…',
                'options': ['every year', 'once in a lifetime for the able',
                            'only for scholars', 'only for men'],
                'correct_index': 1,
                'explanation': 'It is once in a lifetime for those physically '
                               'and financially able.',
                'section': 'Fasting and Hajj: the yearly rhythms',
                'difficulty': 'medium',
            },
            {
                'text': 'A person who prays and gives zakat but is cruel at '
                        'home has…',
                'options': ['completed Islam perfectly',
                            'performed pillars while failing in character',
                            'left the religion', 'no need for repentance'],
                'correct_index': 1,
                'explanation': 'The pillars are the frame; the Prophet ﷺ also '
                               'made character and harm-removal part of faith.',
                'section': 'Fasting and Hajj: the yearly rhythms',
                'difficulty': 'hard',
            },
            {
                'text': 'What does nisab mean?',
                'options': ['The prayer direction',
                            'The minimum wealth threshold for zakat',
                            'The pass mark for Hajj',
                            'The number of pillars'],
                'correct_index': 1,
                'explanation': 'Nisab is the minimum amount of wealth that '
                               'triggers zakat.',
                'section': 'Zakat: the circulating right of the poor',
                'difficulty': 'medium',
            },
        ],
    },

    'The six articles': {
        'one_line': 'The six things a Muslim believes, and why belief is more '
                    'than a list.',
        'objectives': [
            'Name the six articles of faith from the hadith of Jibril.',
            'Explain each article in one clear sentence.',
            'Show how the articles connect to daily conduct.',
            'Avoid the two errors of dry list-memorising and vague spirituality.',
        ],
        'hook': (
            "The same conversation that gave Islam five pillars gave faith six "
            "articles. The Prophet ﷺ was asked, “Tell me about faith.” He "
            "answered with six things to believe: Allah, His angels, His "
            "books, His messengers, the Last Day, and divine decree — its good "
            "and its evil (Sahih Muslim 8). Belief in Islam is therefore not a "
            "feeling without content. It has a shape you can state."
        ),
        'beats': [
            ('Allah: the centre', (
                "The first article is belief in Allah: one, without partner, "
                "without equal, without need. The Qur'an's shortest chapter "
                "states it: “Say, He is Allah, the One, the Eternal. He does "
                "not beget and is not begotten, and there is none comparable "
                "to Him” (112:1–4).\n\n"
                "This is not merely the claim that a creator exists. The "
                "Qur'an assumes most people already believe that. The claim is "
                "that this Creator alone deserves worship, that His names and "
                "attributes are perfect, and that no created thing shares His "
                "knowledge, power or authority. Everything else in the six "
                "articles hangs from this centre."
            )),
            ('Angels and books: the unseen messengers', (
                "The second article is belief in the angels: created beings of "
                "light who do not disobey Allah and who carry out His command. "
                "Jibril brought revelation; Mika'il is associated with rain "
                "and provision; Israfil will blow the trumpet. They are not "
                "to be prayed to or pictured as little gods. Belief in them "
                "means accepting that the universe has servants we do not "
                "see.\n\n"
                "The third article is belief in the books: the Qur'an and the "
                "revelation given to earlier prophets — the Torah, the Gospel, "
                "the Psalms and the scrolls of Ibrahim. Muslims believe the "
                "Qur'an is the final revelation preserved in its original "
                "wording, and that earlier scriptures were altered in "
                "transmission. This is why a Muslim can respect the Bible "
                "without treating every line of it as the direct word of God."
            )),
            ('Messengers and the Last Day', (
                "The fourth article is belief in the messengers: Adam, Nuh, "
                "Ibrahim, Musa, Isa, Muhammad ﷺ and the others named and "
                "unnamed. They were humans chosen to convey a message, not "
                "divine beings. The Qur'an says, “We have certainly sent "
                "messengers before you; among them are those We have told you "
                "about and among them are those We have not” (40:78).\n\n"
                "The fifth article is belief in the Last Day: death, the "
                "grave, resurrection, the gathering, the accounting, the "
                "Scale, the Bridge, Paradise and Hell. This is not a "
                "decorative afterlife. It is the reason justice matters when "
                "no human court is watching. The Qur'an ties it directly to "
                "conduct: “So whoever does an atom's weight of good will see "
                "it, and whoever does an atom's weight of evil will see it” "
                "(99:7–8)."
            )),
            ('Divine decree without fatalism', (
                "The sixth article is belief in *qadar*: that Allah's knowledge "
                "and will encompass everything, the good and the bad. This is "
                "the article that confuses people most. It does not mean that "
                "a person has no choice. The Qur'an constantly commands, "
                "warns, praises and blames — which would be meaningless if "
                "human choice were an illusion.\n\n"
                "The classical formula is: Allah knows what will happen, "
                "wills that it happen, and created the capacity by which it "
                "happens; the servant chooses within that capacity and is "
                "responsible for the choice. The Prophet ﷺ taught the "
                "companions to work and then trust: “Tie your camel and rely "
                "on Allah” (Sunan al-Tirmidhi 2517, graded hasan). Belief in "
                "qadar is a comfort in disaster, not an excuse for laziness or "
                "cruelty."
            )),
        ],
        'text': (
            'يَٰٓأَيُّهَا ٱلَّذِينَ ءَامَنُوٓاْ ءَامِنُواْ بِٱللَّهِ وَرَسُولِهِۦ وَٱلۡكِتَٰبِ ٱلَّذِي نَزَّلَ عَلَىٰ رَسُولِهِۦ وَٱلۡكِتَٰبِ ٱلَّذِيٓ أَنزَلَ مِن قَبۡلُ',
            'O you who have believed, believe in Allah and His Messenger and '
            'the Book which He sent down to His Messenger and the Scripture '
            'which He sent down before.',
            '4:136',
            "The verse commands believers to believe — faith is not a static "
            "possession but a continuing act. It also names the books and "
            "messengers together."
        ),
        'hadith': (
            'Faith is that you believe in Allah, His angels, His books, His '
            'messengers, the Last Day, and that you believe in divine decree, '
            'its good and its evil.',
            'Sahih Muslim 8',
            'H — sahih',
        ),
        'turn': (
            "Write the six articles in a column. Beside each, write one "
            "behaviour it should produce this week: gratitude (Allah), "
            "awareness of unseen witnesses (angels), respect for revelation "
            "(books), following the model (messengers), accountability (Last "
            "Day), and patience with outcomes (qadar). A belief that produces "
            "no behaviour has not yet landed."
        ),
        'slip': (
            "**“Qadar means everything is already decided, so effort is "
            "pointless.”** This is the oldest misuse of the doctrine. The "
            "Qur'an commands effort, forbids oppression, and holds people "
            "responsible. What qadar removes is anxiety about outcomes, not "
            "the duty to act. The companion who asked the Prophet ﷺ whether "
            "to tie his camel was told to tie it and then trust — action "
            "first, reliance second."
        ),
        'practice': (
            "For seven days, end each day with two lines: one thing you chose "
            "well, one outcome you could not control. Say aloud, “I did what "
            "was mine; the rest is with Allah.” This is qadar practised rather "
            "than argued."
        ),
        'recap': [
            'Faith has six articles, named in the hadith of Jibril.',
            'Allah is one, without partner or equal.',
            'Angels and books are real; revelation is not a human invention.',
            'Messengers were humans chosen to convey the message.',
            'The Last Day makes hidden conduct accountable.',
            'Qadar is trust in outcomes, not an excuse to avoid effort.',
        ],
        'check': [
            ('List the six articles of faith.',
             'Allah, His angels, His books, His messengers, the Last Day, and '
             'divine decree, its good and its evil.'),
            ('What does belief in the earlier books require?',
             'Believing they were revealed by Allah, while holding that the '
             'Qur’an is the final and preserved revelation.'),
            ('How does qadar relate to human responsibility?',
             'Allah knows and wills, and grants capacity; the servant chooses '
             'and is accountable. It is not fatalism.'),
        ],
        'key_terms': [
            ('Iman', 'Faith; the six articles are its content.'),
            ('Qadar', 'Divine decree and measure.'),
            ('Rasul', 'A messenger sent with a scripture or message.'),
            ('Akhirah', 'The Hereafter; the Last Day and what follows.'),
        ],
        'sources': [
            {'citation': 'Sahih Muslim 8', 'kind': 'hadith', 'grade': 'sahih',
             'note': 'The six articles of faith.'},
            {'citation': 'Qur’an 4:136', 'kind': 'quran', 'grade': 'quran',
             'note': 'Belief in Allah, His books and messengers.'},
            {'citation': 'Qur’an 112:1–4', 'kind': 'quran', 'grade': 'quran',
             'note': 'The oneness of Allah.'},
            {'citation': 'Sunan al-Tirmidhi 2517', 'kind': 'hadith',
             'grade': 'hasan', 'note': 'Tie your camel and rely on Allah.'},
        ],
        'quiz': [
            {
                'text': 'How many articles of faith are named in the hadith of Jibril?',
                'options': ['Five', 'Six', 'Seven', 'Four'],
                'correct_index': 1,
                'explanation': 'The hadith names Allah, angels, books, '
                               'messengers, the Last Day and qadar.',
                'section': 'Allah: the centre',
                'difficulty': 'easy',
            },
            {
                'text': 'Belief in the angels means…',
                'options': ['worshipping them', 'accepting unseen servants of Allah',
                            'picturing them in art', 'ignoring them'],
                'correct_index': 1,
                'explanation': 'They are created servants who carry out Allah’s '
                               'command; they are not divine.',
                'section': 'Angels and books: the unseen messengers',
                'difficulty': 'easy',
            },
            {
                'text': 'Which book do Muslims believe is preserved in its '
                        'original wording?',
                'options': ['The Torah', 'The Gospel', 'The Qur’an', 'The Psalms'],
                'correct_index': 2,
                'explanation': 'The Qur’an is the final revelation preserved '
                               'in its revealed wording.',
                'section': 'Angels and books: the unseen messengers',
                'difficulty': 'medium',
            },
            {
                'text': 'Qadar is best described as…',
                'options': ['fatalism that removes choice',
                            'Allah’s knowledge and will, with human responsibility',
                            'chance', 'a secret only scholars may discuss'],
                'correct_index': 1,
                'explanation': 'Allah knows and wills; the servant chooses and '
                               'is accountable.',
                'section': 'Divine decree without fatalism',
                'difficulty': 'hard',
            },
            {
                'text': 'Belief in the Last Day is connected to conduct because…',
                'options': ['it replaces worldly law',
                            'it makes hidden deeds accountable',
                            'it removes the need for courts',
                            'it only concerns the afterlife'],
                'correct_index': 1,
                'explanation': 'The atom’s weight of good and evil will be '
                               'seen (99:7–8).',
                'section': 'Messengers and the Last Day',
                'difficulty': 'medium',
            },
            {
                'text': 'The hadith “tie your camel and rely on Allah” teaches…',
                'options': ['do nothing and wait',
                            'act, then trust the outcome',
                            'avoid all planning',
                            'qadar only applies to animals'],
                'correct_index': 1,
                'explanation': 'Effort and tawakkul belong together, not in '
                               'opposition.',
                'section': 'Divine decree without fatalism',
                'difficulty': 'hard',
            },
        ],
    },
}
