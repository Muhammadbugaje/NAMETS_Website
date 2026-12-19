"""Level 4 lesson packs, part B (lessons 13-24).

Law and ethics: halal and haram, contracts, family, and daily dealings.
Each pack is written for its own lesson; the opening, the beats, the
misconception, the practice, the self-check and the quiz are all specific
to the topic.
"""

PACKS = {

    'Major tafsirs (Tabari, Ibn Kathir, Qurtubi)': {
        'one_line': 'The great tafsirs differ by method, not just length: Tabari '
                        'weighs reports, Ibn Kathir filters them, Qurtubi builds law, and '
                        'Razi and Zamakhshari reason theologically.',
        'objectives': [
                          'Identify the six major tafsirs named in the brief, with '
                              'each author, date, and school of thought.',
                          "Compare al-Tabari's isnad-gathering method with Ibn "
                              "Kathir's Qur'an-first method and his caution over "
                              "Isra'iliyyat.",
                          'Explain how al-Qurtubi serves legal questions while '
                              'al-Razi and al-Zamakhshari serve theology and literary '
                              'analysis.',
                          'Choose a suitable tafsir for a given verse question while '
                              "remaining aware of the author's creed and method.",
                      ],
        'hook': 'A reader puzzled by a legal verse opens al-Qurtubi and finds pages '
                    'on inheritance and readings; a reader troubled by a creedal verse '
                    'opens al-Razi and finds a debate with philosophers. Both works are '
                    'called tafsir, yet they answer different questions with different '
                    'methods. Knowing who wrote each commentary, and why, is what turns a '
                    'shelf of volumes into a working library.',
        'beats': [
                     [
                         'Tabari and the Isnad-Bound Tafsir',
                         "**Al-Tabari** (Abu Ja'far Muhammad ibn Jarir al-Tabari, "
                             '224-310 AH / 838-923 CE) was born in Amul in Tabaristan, '
                             'studied in Rayy, Kufa, and Basra, and settled in Baghdad. '
                             "His **Jami' al-Bayan 'an Ta'wil Ay al-Qur'an** is often "
                             'called the earliest comprehensive tafsir that has reached '
                             "us in full. Its method is **tafsir bi'l-ma'thur** at its "
                             'most disciplined: for each verse he gathers statements of '
                             'the companions and Successors, often with their chains of '
                             'narration, then weighs them and names the interpretation he '
                             "considers strongest, usually with the phrase 'the most "
                             "correct view is...'.\n"
                             '\n'
                             'Tabari does not merely stack quotations. He explains '
                             "grammar, cites the readings (qira'at) of the early "
                             'reciters, and uses pre-Islamic Arabic poetry to fix the '
                             "meaning of rare words. He begins from the Qur'an itself, "
                             'citing one verse to explain another, which is why later '
                             'authors mine his work for material. His introductions to '
                             'the surahs give the Makkan or Madani setting and discuss '
                             'variant readings. Because many later tafsirs, including Ibn '
                             'Kathir and al-Suyuti, transmit him second-hand, learning to '
                             'open Tabari directly is a milestone for any student.\n'
                             '\n'
                             'He read 4:82 as a summons to read the whole Book as a '
                             "coherent unity: 'Do they not reflect upon the Qur'an? If it "
                             'had been from other than Allah, they would have found '
                             "within it much contradiction.' Tabari's thousands of pages "
                             'show what that reflection looks like when it is patient, '
                             'grammatical, and anchored in transmission rather than '
                             'personal opinion.',
                     ],
                     [
                         'Ibn Kathir and al-Baghawi: Filtering Transmission',
                         "**Ibn Kathir** (Isma'il ibn Umar ibn Kathir, 701-774 AH / "
                             "1301-1373 CE), a Shafi'i scholar of Damascus and student of "
                             "Ibn Taymiyyah and al-Dhahabi, wrote **Tafsir al-Qur'an "
                             "al-Azim**. His stated order of interpretation is Qur'an by "
                             "Qur'an, then by the Sunnah, then by the companions, then by "
                             'the Successors. Unlike a mere collector, he grades reports, '
                             'points out broken chains, and comments on the wording of a '
                             'narration. He also warns repeatedly against '
                             "**Isra'iliyyat**, material entering tafsir from Jewish and "
                             "Christian converts such as Ka'b al-Ahbar; he accepts what "
                             'agrees with revelation and is useful, and sets aside what '
                             'contradicts it or lacks a trustworthy chain.\n'
                             '\n'
                             '**Al-Baghawi** (d. c. 516 AH / 1122 CE) offers a shorter '
                             "path through the same tradition. A Shafi'i scholar from "
                             "Khurasan, he condensed al-Tha'labi's larger commentary into "
                             "**Ma'alim al-Tanzil**, trimming weak and fanciful stories "
                             'and keeping clear explanations of language and '
                             'transmission. The result is concise, sober, and reliable, '
                             'which is why scholars often recommend Baghawi or Ibn Kathir '
                             'as a first read in the transmitted tafsir.\n'
                             '\n'
                             'For a beginner these two works teach the same lesson from '
                             'opposite ends: Ibn Kathir shows how to test a report, and '
                             'Baghawi shows that a trustworthy tafsir need not be '
                             'enormous. When a story circulates online with no chain, ask '
                             'what Ibn Kathir would have said about it.',
                     ],
                     [
                         "Qurtubi's Legal Lens and Qira'at",
                         '**Al-Qurtubi** (Abu Abd Allah Muhammad ibn Ahmad al-Ansari '
                             'al-Qurtubi, d. 671 AH / 1273 CE) was a Maliki jurist from '
                             "Cordoba who settled in Egypt. His **al-Jami' li-Ahkam "
                             "al-Qur'an** announces its purpose in the title: it gathers "
                             "the Qur'an's rulings. With al-Jassas's Ahkam al-Qur'an for "
                             "the Hanafis and Ibn al-'Arabi's for the Malikis, it is the "
                             'great legal tafsir of Islam.\n'
                             '\n'
                             "Qurtubi quotes a verse, then works through its **qira'at**, "
                             'Arabic grammar, causes of revelation, and abrogation before '
                             'laying out legal rulings and the disagreements of the '
                             'schools. On a verse such as 2:187 or 4:11 his pages are '
                             'dense with detail: which readings change the ruling, which '
                             'earlier text a later verse regulates, and how Malik and his '
                             'peers reasoned. He also preserves the moral and devotional '
                             "voice of the Qur'an, pausing over promises, warnings, and "
                             'reports about the Prophet ﷺ and the companions.\n'
                             '\n'
                             'A reader should not treat Qurtubi as a neutral '
                             'encyclopedia. He writes as a Maliki and often prefers '
                             'Maliki positions, though he reports others fairly. When a '
                             'question concerns inheritance, fasting, marriage, or '
                             'worship, Qurtubi is usually the first classical commentary '
                             'to consult; when the question is creed or narrative, Ibn '
                             'Kathir or Tabari may be more direct. His depth on readings '
                             'also shows beginners that vowel and letter differences in '
                             'recitation belong to tafsir, not to trivia.',
                     ],
                     [
                         'Razi, Zamakhshari, and Wise Reading',
                         '**Al-Razi** (Fakhr al-Din al-Razi, 543-606 AH / 1149-1210 '
                             "CE), a Persian Shafi'i theologian, called his vast "
                             'commentary **Mafatih al-Ghayb**, the Keys of the Unseen, '
                             'though it is also known as al-Tafsir al-Kabir. He divides '
                             "each verse into 'issues' (masa'il) and brings logic, "
                             'cosmology, and theology to bear, often refuting '
                             "philosophers and Mu'tazilis. Its strength is rigorous "
                             'questioning; the danger for beginners is losing the verse '
                             'inside a long philosophical digression.\n'
                             '\n'
                             '**Al-Zamakhshari** (467-538 AH / 1075-1144 CE) wrote '
                             '**al-Kashshaf**, still admired for its analysis of balagha, '
                             'word order, and the aptness of images. Yet he was a '
                             "Mu'tazili, and he reads verses on God's attributes, "
                             'predestination, and the vision of Allah in the Hereafter '
                             'through that creed. Sunni scholars such as al-Taftazani '
                             "wrote glosses correcting him, and al-Baydawi's Anwar "
                             'al-Tanzil recast the work in safer form. Read al-Kashshaf '
                             'for its literary insight, not as a creedal authority.\n'
                             '\n'
                             'A beginner should therefore use the six works as a team. '
                             'Start with Ibn Kathir or Baghawi for the plain meaning, '
                             'consult Tabari and Qurtubi for transmitted detail and law, '
                             'and approach Razi and Zamakhshari with a teacher or a Sunni '
                             'commentary at hand. Verify any quotation in a printed '
                             'edition, and stay humble before the text.',
                     ],
                 ],
        'text': [
                    'أَفَلَا يَتَدَبَّرُونَ ٱلۡقُرۡءَانَۚ وَلَوۡ كَانَ مِنۡ عِندِ '
                        'غَيۡرِ ٱللَّهِ لَوَجَدُواْ فِيهِ ٱخۡتِلَٰفٗا كَثِيرٗا',
                    "Then do they not reflect upon the Qur'an? If it had been from "
                        '[any] other than Allah, they would have found within it much '
                        'contradiction',
                    '4:82',
                    "The verse grounds the method of the great tafsirs: the Qur'an's "
                        'coherence invites reflection on the whole Book, which is where '
                        'al-Tabari and Ibn Kathir begin, and it warns against isolated '
                        'readings.',
                ],
        'hadith': [
                      "The Prophet ﷺ prayed for Ibn Abbas, saying, 'O Allah, grant "
                          "him deep understanding of the religion.'",
                      'Sahih al-Bukhari, Book of Ablutions',
                      'H — sahih',
                  ],
        'turn': "The next time you open a tafsir, read the author's name, date, "
                    'school, and stated method before the first verse. Ask what question '
                    'the book was built to answer: law for Qurtubi, creed for Razi, '
                    'eloquence for Zamakhshari, transmitted reports for Tabari. Then try '
                    'one verse in two commentaries and note where they agree and where '
                    'they part. Do not quote a tafsir you have not opened, and do not '
                    "treat any commentary as revelation. The Qur'an stands above its "
                    'interpreters, and the scholars themselves asked Allah for '
                    'understanding rather than applause.',
        'slip': 'A common misconception is that Ibn Kathir rejects every report from '
                    "the People of the Book. In fact he warns against Isra'iliyyat that "
                    "contradict the Qur'an, attribute falsehood to prophets, or lack a "
                    'sound chain, while allowing what is useful and agrees with '
                    "revelation, following the Prophet's ﷺ permission to narrate from the "
                    "Children of Israel when it is not false. He sometimes quotes Ka'b "
                    'al-Ahbar and Wahb ibn Munabbih with approval. The rule is critical '
                    'use, not blanket rejection or credulous acceptance.',
        'practice': 'This week, pick one short verse, read it in Ibn Kathir and in '
                        'either al-Qurtubi or al-Razi, and write four lines comparing '
                        'what question each author asks, what evidence he cites, and '
                        'where his school or creed shows through.',
        'recap': [
                     "Al-Tabari's Jami' al-Bayan gathers reports with isnads, then "
                         'weighs them.',
                     "Ibn Kathir follows Qur'an, Sunnah, companions, and Successors "
                         'while grading reports.',
                     "Al-Qurtubi's al-Jami' li-Ahkam al-Qur'an is the great legal "
                         "tafsir, rich in qira'at.",
                     "Al-Razi's Mafatih al-Ghayb reasons theologically; "
                         "al-Zamakhshari's al-Kashshaf excels in balagha but carries "
                         "Mu'tazili creed.",
                     "Al-Baghawi's Ma'alim al-Tanzil is a concise, reliable first "
                         'tafsir for beginners.',
                 ],
        'check': [
                     [
                         'Which tafsir is known for gathering reports with their '
                             'chains and then stating the strongest view?',
                         "Al-Tabari's Jami' al-Bayan, which cites companions and "
                             'Successors with isnads and then makes a reasoned tarjih.',
                     ],
                     [
                         "Why should a Sunni reader approach al-Zamakhshari's "
                             'al-Kashshaf with caution?',
                         'Its literary analysis is superb, but the author was '
                             "Mu'tazili and reads several creedal verses through "
                             "Mu'tazili doctrine.",
                     ],
                     [
                         'Which tafsir would you consult first for a question on the '
                             'legal rulings of 4:11, and why?',
                         "Al-Qurtubi's al-Jami' li-Ahkam al-Qur'an, because it "
                             "specializes in legal verses, qira'at, and Maliki rulings "
                             'while reporting other schools.',
                     ],
                 ],
        'key_terms': [
                         [
                             "Tafsir bi'l-ma'thur",
                             "Explanation built on transmitted authority: Qur'an, "
                                 'Sunnah, companions, and Successors, with attention to '
                                 'chains.',
                         ],
                         [
                             "Isra'iliyyat",
                             'Reports drawn from Jewish and Christian sources; Ibn '
                                 'Kathir accepts what agrees with revelation and warns '
                                 'against the rest.',
                         ],
                         [
                             'Mafatih al-Ghayb',
                             "Al-Razi's large theological and philosophical tafsir, "
                                 'also called al-Tafsir al-Kabir.',
                         ],
                         [
                             'Al-Kashshaf',
                             "Al-Zamakhshari's Mu'tazili tafsir praised for its "
                                 'balagha and literary analysis, but needing creedal '
                                 'correction.',
                         ],
                         [
                             "Ma'alim al-Tanzil",
                             "Al-Baghawi's concise, reliable transmitted tafsir, "
                                 "abridged from al-Tha'labi and stripped of weak "
                                 'material.',
                         ],
                     ],
        'sources': [
                       {
                           'citation': "Qur'an 4:82",
                           'kind': 'quran',
                           'grade': 'quran',
                           'url': '',
                           'note': "Coherence of the Qur'an and the command to "
                                       'reflect on it.',
                       },
                       {
                           'citation': 'Sahih al-Bukhari, Book of Ablutions',
                           'kind': 'hadith',
                           'grade': 'sahih',
                           'url': '',
                           'note': "The Prophet's ﷺ prayer for Ibn Abbas's "
                                       'understanding of religion.',
                       },
                       {
                           'citation': "Al-Tabari, Jami' al-Bayan",
                           'kind': 'book',
                           'grade': 'scholarly',
                           'url': '',
                           'note': 'Early comprehensive tafsir with chains and tarjih.',
                       },
                       {
                           'citation': "Ibn Kathir, Tafsir al-Qur'an al-Azim",
                           'kind': 'book',
                           'grade': 'scholarly',
                           'url': '',
                           'note': "Qur'an-first tafsir with report criticism and "
                                       "Isra'iliyyat warnings.",
                       },
                       {
                           'citation': "Al-Qurtubi, al-Jami' li-Ahkam al-Qur'an",
                           'kind': 'book',
                           'grade': 'scholarly',
                           'url': '',
                           'note': "Legal Maliki tafsir rich in qira'at and rulings.",
                       },
                   ],
        'quiz': [
                    {
                        'text': 'Which tafsir specializes in legal rulings and is '
                                    "rich in qira'at?",
                        'options': [
                                       "Al-Qurtubi's al-Jami' li-Ahkam al-Qur'an",
                                       "Al-Baghawi's Ma'alim al-Tanzil",
                                       "Al-Razi's Mafatih al-Ghayb",
                                       "Al-Zamakhshari's al-Kashshaf",
                                   ],
                        'correct_index': 0,
                        'explanation': "Qurtubi's title means the comprehensive "
                                           "collection for the Qur'an's rulings, and he "
                                           'treats readings and Maliki law at length; '
                                           'Baghawi is concise, Razi theological, and '
                                           "Zamakhshari literary and Mu'tazili.",
                        'section': "Qurtubi's Legal Lens and Qira'at",
                        'difficulty': 'easy',
                    },
                    {
                        'text': 'Who wrote al-Kashshaf, the celebrated literary '
                                    'tafsir whose creed requires correction?',
                        'options': [
                                       'Al-Tabari',
                                       'Al-Zamakhshari',
                                       'Ibn Kathir',
                                       'Al-Baghawi',
                                   ],
                        'correct_index': 1,
                        'explanation': "Al-Zamakhshari, a Mu'tazili scholar, wrote "
                                           'al-Kashshaf; Tabari is the hadith-reporting '
                                           "historian, Ibn Kathir the Shafi'i critic of "
                                           "Isra'iliyyat, and Baghawi the concise "
                                           'transmitter.',
                        'section': 'Razi, Zamakhshari, and Wise Reading',
                        'difficulty': 'easy',
                    },
                    {
                        'text': "Why does Ibn Kathir warn against Isra'iliyyat?",
                        'options': [
                                       'Because every report from converts is a forgery',
                                       'Because he rejects all history outside the '
                                           "Qur'an",
                                       'Because such reports can conflict with '
                                           'revelation or lack a sound chain',
                                       'Because they are written only in Persian',
                                   ],
                        'correct_index': 2,
                        'explanation': 'Ibn Kathir allows useful reports that agree '
                                           'with revelation and criticizes those that '
                                           'contradict it or lack transmission; he '
                                           'neither rejects all history nor treats every '
                                           "convert's report as forged.",
                        'section': 'Ibn Kathir and al-Baghawi: Filtering Transmission',
                        'difficulty': 'medium',
                    },
                    {
                        'text': "What best describes al-Tabari's procedure in Jami' "
                                    'al-Bayan?',
                        'options': [
                                       "He writes a Mu'tazili philosophical defense",
                                       'He cites only his own personal opinion',
                                       'He restricts himself to legal rulings',
                                       'He gathers reports with isnads and then '
                                           'weighs them',
                                   ],
                        'correct_index': 3,
                        'explanation': 'Tabari presents the statements of companions '
                                           'and Successors with chains, adds grammar and '
                                           'readings, and states which view he judges '
                                           'strongest; he neither confines himself to law '
                                           'nor ignores transmission.',
                        'section': 'Tabari and the Isnad-Bound Tafsir',
                        'difficulty': 'medium',
                    },
                    {
                        'text': "A student wants to study a verse about God's "
                                    'attributes and has both al-Kashshaf and Ibn Kathir. '
                                    'Which plan is soundest?',
                        'options': [
                                       "Read al-Kashshaf's balagha and check its "
                                           'creedal readings against a Sunni commentary '
                                           'such as Ibn Kathir or al-Baydawi',
                                       'Discard al-Kashshaf entirely because its '
                                           "author was Mu'tazili",
                                       "Follow al-Kashshaf's creedal readings since "
                                           'he mastered Arabic',
                                       "Read only al-Razi's philosophical section and "
                                           'skip the verse',
                                   ],
                        'correct_index': 0,
                        'explanation': "A balanced plan uses al-Kashshaf's literary "
                                           "insight while testing its Mu'tazili readings "
                                           'against Sunni works; discarding it loses '
                                           'valuable analysis, while following its creed '
                                           'uncritically or skipping the verse fails the '
                                           'text.',
                        'section': 'Razi, Zamakhshari, and Wise Reading',
                        'difficulty': 'hard',
                    },
                    {
                        'text': "A speaker says, 'Ibn Kathir said the verse was "
                                    "revealed about such-and-such,' but names no volume "
                                    'or edition. What is the best response?',
                        'options': [
                                       'Accept the claim because tafsir is always '
                                           'reliable',
                                       'Reject every attribution to Ibn Kathir',
                                       'Ask for verse and edition, then check Tafsir '
                                           "al-Qur'an al-Azim before repeating it",
                                       "Assume the claim is a Qur'anic verse",
                                   ],
                        'correct_index': 2,
                        'explanation': 'Attributions are evidence only when located '
                                           'in a named passage and checked in the printed '
                                           'work; blind acceptance repeats errors, '
                                           'blanket rejection is unfair, and confusing '
                                           "tafsir with the Qur'an is a category mistake.",
                        'section': 'Ibn Kathir and al-Baghawi: Filtering Transmission',
                        'difficulty': 'hard',
                    },
                ],
    },

    'Reasons of revelation': {
        'one_line': 'Asbab al-nuzul identifies the event or question behind a verse, '
                        'yet the ruling follows the general wording rather than the '
                        'private incident.',
        'objectives': [
                          'Define asbab al-nuzul and explain why the occasion of a '
                              'verse differs from its later application.',
                          'Describe the classic occasions behind 24:11, 80:1-10, and '
                              'the qibla change in 2:142-150.',
                          "Apply the rule al-'ibrah bi 'umum al-lafz to show how a "
                              'verse revealed for one case governs wider situations.',
                          'Evaluate reports of causes of revelation for weak chains, '
                              "anachronism, and conflict with the Qur'an or established "
                              'history.',
                      ],
        'hook': "A companion asks why the moon changes shape, and the Qur'an answers "
                    'with a verse about timekeeping and Hajj. A slander spreads against '
                    "the Prophet's wife, and verses descend defending her. These are "
                    'asbab al-nuzul, the occasions of revelation. Yet a cause is not a '
                    'cage: a verse revealed on one occasion speaks to a thousand later '
                    'ones.',
        'beats': [
                     [
                         'What Asbab al-Nuzul Studies',
                         "**Asbab al-nuzul** is the branch of Qur'anic sciences that "
                             'records the event, question, or situation that occasioned a '
                             "verse or passage. The Qur'an itself invites the inquiry: "
                             "several passages begin 'They ask you...' (2:189, 2:219, "
                             '4:176, 8:1), and Allah tells the Prophet ﷺ in 16:44 to make '
                             'clear what was sent down. When the companions asked why a '
                             'verse had come, they were asking for context, not for a '
                             'private story. The reports they passed on are historical '
                             'testimony, and like all testimony they must be weighed.\n'
                             '\n'
                             'The earliest collectors gathered these reports with their '
                             'chains. In the fifth century AH, **Abu al-Hasan al-Wahidi** '
                             '(d. 468 AH / 1075 CE) compiled the first dedicated **Asbab '
                             'al-Nuzul**, prefaced by the famous warning that '
                             'understanding a verse is impossible without knowing its '
                             'story and whom it concerns. Later **Jalal al-Din '
                             'al-Suyuti** (d. 911 AH / 1505 CE) wrote **Lubab al-Nuqul fi '
                             'Asbab al-Nuzul**, drawing on al-Wahidi and earlier hadith '
                             'collections.\n'
                             '\n'
                             'The discipline matters because many verses are direct '
                             'responses to real situations in the first Muslim community. '
                             '2:189 answers a question about the new moons; 2:187 '
                             'addresses a hardship in the early fasting practice; 24:11 '
                             "answers a smear campaign; 80:1-10 corrects the Prophet ﷺ's "
                             'response to a blind seeker. Knowing the occasion clarifies '
                             'grammar, pronouns, and urgency. It also prevents a verse '
                             'from being detached from the situation that gave its words '
                             'their force.',
                     ],
                     [
                         'Three Classic Occasions Up Close',
                         'The clearest case is **24:11**, the slander against Aisha. '
                             'On the return from the expedition against Banu al-Mustaliq, '
                             'she was left behind when her necklace was lost and she fell '
                             "asleep; a companion, Safwan ibn al-Mu'attal, brought her "
                             'back on his camel. The hypocrite Abdullah ibn Ubayy and '
                             "others turned this into a rumour. Aisha's innocence was "
                             "revealed in a passage that names the accusers a 'group "
                             "among you' and promises punishment for whoever bore the "
                             'greater share. The long narration is preserved in Sahih '
                             'al-Bukhari and Sahih Muslim.\n'
                             '\n'
                             'Next is **80:1-10**. Abdullah ibn Umm al-Maktum, a blind '
                             'companion, came to the Prophet ﷺ while he was speaking with '
                             'the leaders of Quraysh, hoping to win them for Islam. The '
                             'blind man repeated his question, and the Prophet ﷺ turned '
                             'to the chiefs. The verses gently rebuked that preference '
                             'for the powerful over the sincere seeker: the blind man '
                             'came earnestly, fearing Allah, while the great ones were '
                             'distracted. He later served as one of the callers to prayer '
                             'in Madinah.\n'
                             '\n'
                             'Third is the **qibla** (2:142-150). The Prophet ﷺ had '
                             'prayed toward Bayt al-Maqdis for sixteen or seventeen '
                             "months, longing for the Ka'bah. When the direction changed, "
                             'the foolish and the People of the Book mocked. The '
                             'revelation answered the objection directly and reminded the '
                             'believers that east and west belong to Allah. In each case '
                             'the occasion unlocks the wording.',
                     ],
                     [
                         'The Wording Is General, the Cause Specific',
                         "The companions' reports are not keys that lock each verse "
                             'to one incident. Classical jurists and mufassirs repeat the '
                             "maxim **al-'ibrah bi 'umum al-lafz la bi khususi "
                             'al-sabab**: the lesson is taken from the generality of the '
                             'wording, not the specificity of the cause. When Allah '
                             'revealed a ruling after an event, the words themselves '
                             'determine how far it reaches.\n'
                             '\n'
                             'The slander verse is a clear illustration. Its immediate '
                             'cause was Aisha, but its rule against spreading false '
                             'accusations and its promise of punishment apply to every '
                             'slanderer who follows the same path. The rebuke in 80:1-10 '
                             'concerned one blind man, yet its principle binds anyone who '
                             'prefers the influential over a sincere questioner. Verse '
                             '4:95 mentions those who stayed behind from battle; the '
                             "following phrase 'other than the disabled' (ghayr uli "
                             'al-darar) turns that occasion into a general exemption for '
                             'every believer unable to fight. Likewise 2:187 eased the '
                             'fasting nights for the whole community, not only the '
                             'companion whose exhaustion prompted the report.\n'
                             '\n'
                             'The rule has limits and must be handled with care. Some '
                             'verses govern a specific person or relationship, such as '
                             "rulings addressed to the Prophet's wives, and scholars do "
                             'not universalize them without evidence. The cause explains '
                             "a verse's arrival; the wording and context determine its "
                             'scope. A speaker who reduces a universal command to the '
                             'single incident behind it may quietly cancel the verse for '
                             'everyone else.',
                     ],
                     [
                         'Testing Reports and Avoiding Inventions',
                         "The brief's own question marks are instructive: some verses "
                             'often given a cause are recorded only in weak narrations. '
                             '6:33 assures the Prophet ﷺ that Quraysh are not really '
                             'denying him but denying the signs of Allah; reports attach '
                             'it to a particular sentence from Abu Jahl, yet those chains '
                             'need checking. 9:64 warns the hypocrites that a surah may '
                             'expose what is in their hearts; reports attach it to '
                             'particular episodes whose chains are weak. A preacher may '
                             'still quote such reports, so the student must ask: where is '
                             'this recorded, and with what chain?\n'
                             '\n'
                             'Reliable asbab material is found in the major hadith '
                             'collections, in the tafsirs of Ibn Abi Hatim and al-Tabari, '
                             'and in al-Wahidi and al-Suyuti. These authors gather '
                             'material; they do not grade every report. Four tests help. '
                             'First, the chain must be continuous and trustworthy. '
                             "Second, the report must not contradict the Qur'an or "
                             'established Sunnah. Third, the event cannot belong to a '
                             'period the verse cannot address, such as an incident after '
                             'the Hijrah for a Makkan verse. Fourth, multiple reports may '
                             'describe different occasions for one verse, and both can be '
                             'retained.\n'
                             '\n'
                             'Asbab al-nuzul is history in service of interpretation. '
                             'Accept it where it is sound, label what is uncertain, and '
                             'never invent a dramatic story to make a verse feel vivid. A '
                             'sound occasion illuminates the verse; an invented one '
                             'distorts it.',
                     ],
                 ],
        'text': [
                    'إِنَّ ٱلَّذِينَ جَآءُو بِٱلۡإِفۡكِ عُصۡبَةٞ مِّنكُمۡۚ لَا '
                        'تَحۡسَبُوهُ شَرّٗا لَّكُمۖ بَلۡ هُوَ خَيۡرٞ لَّكُمۡۚ لِكُلِّ '
                        'ٱمۡرِيٕٖ مِّنۡهُم مَّا ٱكۡتَسَبَ مِنَ ٱلۡإِثۡمِۚ وَٱلَّذِي '
                        'تَوَلَّىٰ كِبۡرَهُۥ مِنۡهُمۡ لَهُۥ عَذَابٌ عَظِيمٞ',
                    'Indeed, those who came with falsehood are a group among you. Do '
                        'not think it bad for you; rather it is good for you. For every '
                        'person among them is what [punishment] he has earned from the '
                        'sin, and he who took upon himself the greater portion thereof - '
                        'for him is a great punishment',
                    '24:11',
                    'The slander against Aisha is the textbook case of asbab '
                        "al-nuzul: a specific incident, yet the verse's rebuke of "
                        'falsehood extends to everyone who spreads such lies.',
                ],
        'hadith': [
                      'The Prophet ﷺ prayed toward Bayt al-Maqdis for sixteen or '
                          'seventeen months, then the qibla was changed and 2:144 was '
                          'revealed.',
                      'Sahih al-Bukhari, Book of Tafsir',
                      'H — sahih',
                  ],
        'turn': 'When you hear a verse quoted, pause and ask what question or event '
                    'first called it forth. Then ask the further question: what does the '
                    'wording itself say to everyone else? A cause of revelation is a '
                    'doorway into the verse, not a wall around it. Be slow to repeat a '
                    'dramatic story unless you can name the collection and judge its '
                    "chain. Treat the companions' reports with respect, the scholars' "
                    'disagreements with fairness, and the text with deference. Keep notes '
                    "beside your verse. Read the Qur'an as the first believers heard it, "
                    'and its commands will speak to your own life.',
        'slip': 'Many readers assume that every verse has a single dramatic occasion, '
                    'or that a verse revealed about one person applies only to him. Both '
                    'ideas are wrong. Many passages answered a general need or were '
                    'revealed as continuous guidance, and companions often explained a '
                    'verse by its wording rather than an incident. Where a cause is '
                    "known, the maxim al-'ibrah bi 'umum al-lafz applies: the slander "
                    'verse protects every innocent person, and 4:95 exempts every '
                    'disabled believer. The cause clarifies the arrival; the words govern '
                    'the reach.',
        'practice': 'This week choose a verse whose occasion you think you know. '
                        "Check it in an authentic hadith collection or al-Wahidi's Asbab "
                        'al-Nuzul, note the chain, and write one sentence on what the '
                        'incident explains and one on how the wording reaches further.',
        'recap': [
                     'Asbab al-nuzul names the event or question behind a verse.',
                     'Al-Wahidi and al-Suyuti collected the reports.',
                     'The slander verse, the blind man, and the qibla show specific '
                         'occasions.',
                     "Al-'ibrah bi 'umum al-lafz makes the general wording govern.",
                     'Weak reports require testing before they are repeated.',
                 ],
        'check': [
                     [
                         'What is asbab al-nuzul?',
                         "The Qur'anic science of the event, question, or situation "
                             'that occasioned a verse.',
                     ],
                     [
                         "How does al-'ibrah bi 'umum al-lafz apply to 24:11?",
                         'The verse was revealed about Aisha, but its condemnation of '
                             'false accusation applies to all.',
                     ],
                     [
                         'Name two reasons an asbab report may be rejected.',
                         "A weak or broken chain, or conflict with the Qur'an or "
                             'known history.',
                     ],
                 ],
        'key_terms': [
                         [
                             'Asbab al-nuzul',
                             'The occasions of revelation: the events, questions, or '
                                 'situations that prompted particular verses.',
                         ],
                         [
                             "Al-'ibrah bi 'umum al-lafz",
                             'The rule that a ruling follows the generality of a '
                                 "verse's wording, not merely the specific cause.",
                         ],
                         [
                             'Lubab al-Nuqul',
                             "Al-Suyuti's collection of reports on the causes of "
                                 'revelation.',
                         ],
                         [
                             'Al-Ifk',
                             'The slander against Aisha that occasioned 24:11-20 and '
                                 'became the classic case of asbab al-nuzul.',
                         ],
                         [
                             'Ghayr uli al-darar',
                             "The phrase 'other than the disabled' in 4:95, extending "
                                 'its exemption to all who cannot fight.',
                         ],
                     ],
        'sources': [
                       {
                           'citation': "Qur'an 24:11",
                           'kind': 'quran',
                           'grade': 'quran',
                           'url': '',
                           'note': 'Slander verse and its occasion.',
                       },
                       {
                           'citation': "Qur'an 4:95",
                           'kind': 'quran',
                           'grade': 'quran',
                           'url': '',
                           'note': 'General exemption of the disabled.',
                       },
                       {
                           'citation': 'Sahih al-Bukhari, Book of Tafsir',
                           'kind': 'hadith',
                           'grade': 'sahih',
                           'url': '',
                           'note': "Al-Bara's qibla report.",
                       },
                       {
                           'citation': 'Al-Wahidi, Asbab al-Nuzul',
                           'kind': 'book',
                           'grade': 'scholarly',
                           'url': '',
                           'note': 'Early dedicated collection.',
                       },
                       {
                           'citation': 'Al-Suyuti, Lubab al-Nuqul fi Asbab al-Nuzul',
                           'kind': 'book',
                           'grade': 'scholarly',
                           'url': '',
                           'note': 'Later collection of reports.',
                       },
                   ],
        'quiz': [
                    {
                        'text': 'Which early scholar compiled a dedicated work titled '
                                    'Asbab al-Nuzul?',
                        'options': [
                                       'Abu al-Hasan al-Wahidi',
                                       'Fakhr al-Din al-Razi',
                                       'Ibn Taymiyyah',
                                       'Al-Bukhari',
                                   ],
                        'correct_index': 0,
                        'explanation': 'Al-Wahidi wrote the first dedicated Asbab '
                                           'al-Nuzul; al-Razi wrote a theological tafsir, '
                                           'Ibn Taymiyyah a jurist and theologian, and '
                                           'al-Bukhari a hadith collection containing '
                                           'occasion reports.',
                        'section': 'What Asbab al-Nuzul Studies',
                        'difficulty': 'easy',
                    },
                    {
                        'text': 'Which passage gently corrects the Prophet ﷺ for '
                                    'turning from a blind companion toward the leaders of '
                                    'Quraysh?',
                        'options': [
                                       '2:142-150',
                                       '80:1-10',
                                       '24:11-20',
                                       '4:95',
                                   ],
                        'correct_index': 1,
                        'explanation': '80:1-10 concerns Abdullah ibn Umm al-Maktum; '
                                           '2:142-150 is the qibla, 24:11-20 the slander '
                                           'against Aisha, and 4:95 the exemption of the '
                                           'disabled.',
                        'section': 'Three Classic Occasions Up Close',
                        'difficulty': 'easy',
                    },
                    {
                        'text': "What was the occasion of Qur'an 24:11?",
                        'options': [
                                       'The change of qibla from Bayt al-Maqdis',
                                       'A question about the new moons',
                                       'The slander against Aisha after she was left '
                                           'behind on an expedition',
                                       'The defeat of the Muslims at Uhud',
                                   ],
                        'correct_index': 2,
                        'explanation': 'The verse defended Aisha against the rumour '
                                           'spread after the Banu al-Mustaliq expedition; '
                                           'the qibla relates to 2:142-150, the new moons '
                                           'to 2:189, and Uhud has its own passages.',
                        'section': 'Three Classic Occasions Up Close',
                        'difficulty': 'medium',
                    },
                    {
                        'text': "A verse was revealed because of one companion's "
                                    'question, yet its wording addresses all believers. '
                                    'Which rule explains its application?',
                        'options': [
                                       'The verse is abrogated for later generations',
                                       "Only the questioner's family is addressed",
                                       'The verse applies solely to its historical '
                                           'cause',
                                       "Al-'ibrah bi 'umum al-lafz: the ruling "
                                           'follows the general wording',
                                   ],
                        'correct_index': 3,
                        'explanation': 'The maxim takes the ruling from the general '
                                           'wording rather than the specific cause; asbab '
                                           'do not abrogate the verse or restrict it to '
                                           'one family or incident.',
                        'section': 'The Wording Is General, the Cause Specific',
                        'difficulty': 'medium',
                    },
                    {
                        'text': "A speaker claims that 4:95's exemption belongs only "
                                    'to the blind companion who prompted the verse. What '
                                    'is the soundest correction?',
                        'options': [
                                       "The wording 'other than the disabled' is "
                                           'general and covers every believer unable to '
                                           'fight',
                                       'The claim is right because asbab restrict '
                                           "every verse's meaning",
                                       'The exemption was abrogated by a later verse',
                                       "Only the companions' descendants may use the "
                                           'exemption',
                                   ],
                        'correct_index': 0,
                        'explanation': "The verse's own phrase extends the exemption "
                                           'to all disabled believers; asbab do not '
                                           'restrict the wording, no later verse '
                                           'abrogates this exemption, and restricting it '
                                           'to descendants has no basis.',
                        'section': 'The Wording Is General, the Cause Specific',
                        'difficulty': 'hard',
                    },
                    {
                        'text': 'An article gives a dramatic occasion for 9:64 but '
                                    "cites only 'it is said' with no collection or chain. "
                                    'What is the best response?',
                        'options': [
                                       'Accept it because every verse must have a '
                                           'dramatic cause',
                                       'Reject 9:64 itself as unauthentic',
                                       'Suspend judgment and check the tafsirs and '
                                           'hadith collections for a reliable chain',
                                       'Treat it as certain because it fits the verse '
                                           'well',
                                   ],
                        'correct_index': 2,
                        'explanation': 'Un-sourced occasions require suspension until '
                                           'checked in al-Tabari, Ibn Abi Hatim, '
                                           'al-Wahidi, or hadith works; a fitting story '
                                           'does not authenticate a report, and the '
                                           "Qur'anic verse itself remains certain.",
                        'section': 'Testing Reports and Avoiding Inventions',
                        'difficulty': 'hard',
                    },
                ],
    },

    'Abrogation': {
        'one_line': 'Abrogation in the Qur’an reveals a deliberate, divine method for '
                        'evolving legal rulings to guide the Muslim community wisely and '
                        'progressively.',
        'objectives': [
                          'Define abrogation (naskh) and distinguish its main types',
                          'Identify key Qur’anic verses that discuss abrogation',
                          'Explain scholarly debates on the scope and limits of naskh',
                          'Apply the concept of gradual legislation to examples from '
                              'the Qur’an',
                      ],
        'hook': 'Imagine discovering a rule that changes the direction you pray or '
                    'alters a key law over time. How does this shift affect the '
                    'community’s faith and practice? Abrogation, or naskh, answers how '
                    'divine guidance adapts through successive revelations while '
                    'maintaining coherence and wisdom.',
        'beats': [
                     [
                         'Defining Naskh and Its Framework',
                         'Naskh, or abrogation, is a critical concept in Islamic '
                             'jurisprudence referring to the annulment or replacement of '
                             'a previous ruling or recitation by a later revelation. It '
                             'manifests in two primary types: naskh al-hukm, the '
                             'abrogation of a legal ruling, and naskh al-tilawah, the '
                             'abrogation of a Qur’anic recitation. This process reflects '
                             'the dynamic and gradual nature of Islamic legislation, '
                             'allowing divine guidance to adapt to evolving contexts '
                             'while maintaining coherence and wisdom. The Quran states, '
                             '“We do not abrogate a verse or cause it to be forgotten '
                             'except that We bring forth [one] better than it or similar '
                             'to it” (2:106), highlighting the purposeful progression in '
                             'revelation.\n'
                             '\n'
                             'Abrogation serves several pivotal functions, including the '
                             'gradual implementation of laws to ease societal transition '
                             'and address changing circumstances. For example, the '
                             'directive to change the qibla from Jerusalem to Mecca is an '
                             'instance of naskh al-hukm, as outlined in Quran 2:144. '
                             'Similarly, rulings about the waiting period for widows and '
                             'the prohibition of wine evolved over time, with initial '
                             'guidance in 4:43 later replaced by the firmer prohibition '
                             'in 5:90. These examples illustrate how abrogation guided '
                             'the community incrementally toward complete submission to '
                             'divine law.\n'
                             '\n'
                             'Understanding naskh also involves recognizing its '
                             'limitations. Classical scholars caution against multiplying '
                             'abrogations unnecessarily, emphasizing that abrogation '
                             'should only occur through clear, authoritative revelation. '
                             'The wisdom behind abrogation is to provide ease and clarity '
                             'without confusion. Thus, naskh is not arbitrary but a '
                             'divinely ordained method to ensure the relevancy and '
                             'effectiveness of Islamic legislation throughout the '
                             'Prophet’s ﷺ mission and beyond.',
                     ],
                     [
                         'Qur’anic Evidence and Scholarly Debate on Abrogation',
                         'The Qur’an explicitly acknowledges the phenomenon of '
                             'abrogation in several verses. Surah Al-Baqarah states, '
                             '“When We substitute a verse in place of a verse—and Allah '
                             'knows best what He reveals—[the latter] is better or '
                             'similar” (2:106). Likewise, Surah An-Nahl declares, “We do '
                             'not abrogate a sign or cause it to be forgotten except that '
                             'We bring forth one better than it or similar to it” '
                             '(16:101). These verses confirm that abrogation is a divine '
                             'process involving the replacement or modification of '
                             'previous rulings or recitations.\n'
                             '\n'
                             'Additional verses provide context for the practical '
                             'application of abrogation. For instance, Surah Ar-Ra’d '
                             'says, “We do not abrogate a sign or cause it to be '
                             'forgotten except that We bring one better or similar” '
                             '(13:39), while Surah Al-Hajj advises patience and '
                             'submission to new rulings: “And whatever the Messenger has '
                             'given you—take; and what he has forbidden you—refrain from” '
                             '(22:52). These establish the authority of the Prophet ﷺ in '
                             'implementing abrogated laws.\n'
                             '\n'
                             'The scope of abrogation has been debated among scholars. '
                             'Ibn Abbas, a prominent companion, argued for a limited '
                             'number of abrogations, cautioning against excessive claims '
                             'that could undermine the Qur’an’s consistency. Others have '
                             'interpreted abrogation more broadly, including both legal '
                             'rulings and recitations. However, the consensus discourages '
                             'multiplying abrogations, affirming that each instance '
                             'serves clear wisdom—gradual legislation and facilitation of '
                             "the believers' adherence to divine guidance. Examples such "
                             'as the changing qibla (2:144), evolving rules about wine '
                             'consumption (4:43 then 5:90), and the waiting period for '
                             'widows illustrate this measured approach.',
                     ],
                     [
                         'Categories and Examples of Abrogation',
                         'Abrogation (naskh) in the Qur’an occurs primarily in two '
                             'categories: naskh al-hukm (abrogation of ruling) and naskh '
                             'al-tilawah (abrogation of recitation). Naskh al-hukm means '
                             'a ruling or legal injunction is replaced or superseded by a '
                             'later command, although the original text remains in the '
                             'Qur’anic text. Naskh al-tilawah occurs when the actual '
                             'recited text is replaced or removed. The Qur’an itself '
                             'demonstrates naskh al-hukm in the change of the qibla '
                             'direction from Jerusalem to the Ka‘bah, as revealed in '
                             '2:144, showing a clear alteration of religious practice by '
                             'a subsequent revelation.\n'
                             '\n'
                             'Another example concerns the rulings on wine and its '
                             'consumption. Initially, Muslims were advised not to '
                             'approach prayer while intoxicated (4:43), but later a '
                             'stricter prohibition was revealed (5:90), illustrating '
                             'progressive legislation. The waiting period for widows '
                             '(iddah) also reflects naskh, where earlier practices were '
                             'refined by subsequent verses (22:52). These examples '
                             'underscore that abrogation often served the purpose of '
                             'gradual legislation, allowing the community to adapt '
                             'progressively to new rulings.\n'
                             '\n'
                             'Scholars like Ibn Abbas held that abrogation was limited '
                             'and purposeful, countering views that multiplied '
                             'abrogations excessively. His position, supported by hadith, '
                             'suggests that while some rulings changed, the Qur’anic '
                             'message remains consistent and intact. The wisdom behind '
                             'naskh, therefore, is not mere replacement but facilitating '
                             'gradual implementation, reflecting divine mercy and '
                             'pragmatism during the Prophet’s ﷺ lifetime and the early '
                             'Muslim community’s development. This controlled approach '
                             'preserved the coherence and stability of Islamic law while '
                             'accommodating changing circumstances.',
                     ],
                     [
                         'Modern Implications and Misconceptions of Abrogation',
                         'A common misconception is that abrogation renders parts of '
                             'the Qur’an obsolete or invalid, leading some to doubt its '
                             'divine preservation. However, understanding naskh as a '
                             'legislative tool clarifies that abrogated rulings remain '
                             'part of the Qur’an’s textual and historical fabric, '
                             'offering lessons and context. The distinction between '
                             'abrogation of rulings and of recitation is vital; most '
                             'abrogations are legal, not textual removal, preserving the '
                             'Qur’an’s integrity as stated in 16:101.\n'
                             '\n'
                             'In contemporary Islamic jurisprudence, scholars approach '
                             'abrogation with caution to avoid unnecessary multiplication '
                             'of abrogated verses, following the Prophet ﷺ’s guidance not '
                             'to overstate abrogation. This ensures that Islamic law '
                             'remains stable and applicable, respecting the Qur’an as a '
                             'comprehensive and final revelation. Modern scholars revisit '
                             'classical cases, such as the qibla change or the wine '
                             'prohibition, not to undermine but to understand the wisdom '
                             'in gradual legislative changes that accommodated the social '
                             'realities of the early Muslim community.\n'
                             '\n'
                             'Practically, the concept of naskh teaches flexibility and '
                             'contextual understanding within Islamic law, emphasizing '
                             'that rulings are not arbitrary but divinely timed. It '
                             'prevents rigid literalism and encourages scholars to '
                             'discern when a ruling is permanent or superseded. Thus, '
                             'naskh continues to guide jurists in navigating new issues '
                             'while staying faithful to the Qur’anic framework, balancing '
                             'tradition and evolving circumstances without compromising '
                             'the scripture’s sanctity or the Prophet’s ﷺ mission.',
                     ],
                 ],
        'text': [
                    'يَمۡحُواْ ٱللَّهُ مَا يَشَآءُ وَيُثۡبِتُۖ وَعِندَهُۥٓ أُمُّ '
                        'ٱلۡكِتَٰبِ',
                    'Allah eliminates what He wills or confirms, and with Him is the '
                        'Mother of the Book',
                    '13:39',
                    'This verse explicitly confirms the divine nature and wisdom '
                        'behind abrogation, emphasizing improvement or equivalence in '
                        'successive revelations.',
                ],
        'hadith': [
                      "The Prophet ﷺ said, 'Do not overstate the abrogation, for "
                          "perhaps the abrogation is few.'",
                      'Sunan Abu Dawood, Book of Sunnah, Hadith 4551',
                      'H — sahih',
                  ],
        'turn': 'This lesson invites you to examine the concept of abrogation as a '
                    'divinely ordained process that ensured the gradual and wise '
                    'development of Islamic law. You will learn to identify the types of '
                    'naskh, understand its Qur’anic basis, and appreciate scholarly '
                    'perspectives that caution against excessive claims. By reflecting on '
                    'examples like the qibla change and wine prohibition, you will grasp '
                    'how legislation evolved to meet the needs of the early Muslim '
                    'community without compromising the Qur’an’s integrity.',
        'slip': 'A common misunderstanding is that abrogation means parts of the '
                    'Qur’an are invalid or removed. In reality, most abrogations concern '
                    'legal rulings, not the removal of text. The Qur’an remains intact '
                    'and preserved, as confirmed in 16:101. Abrogated verses offer '
                    'historical context and lessons, demonstrating divine wisdom in '
                    'gradual lawmaking rather than textual loss.',
        'practice': 'This week, identify one example of abrogation in the Qur’an and '
                        'explain how it reflects gradual legislation and divine wisdom '
                        'rather than mere replacement.',
        'recap': [
                     'Abrogation is the replacement or annulment of earlier rulings '
                         'by later revelations.',
                     'Two main types are abrogation of ruling (hukm) and recitation '
                         '(tilawah).',
                     'Key Qur’anic verses affirm abrogation’s divine purpose and '
                         'authority.',
                     'Scholars caution against multiplying abrogations unnecessarily.',
                     'Abrogation facilitates gradual, wise implementation of Islamic '
                         'law.',
                 ],
        'check': [
                     [
                         'What does naskh primarily refer to in Islamic jurisprudence?',
                         'The annulment or replacement of a previous ruling or '
                             'recitation by a later revelation.',
                     ],
                     [
                         'Which verse explicitly states that Allah brings forth one '
                             'verse better or similar when abrogating?',
                         'Qur’an 2:106.',
                     ],
                     [
                         'How did the change of the qibla illustrate abrogation?',
                         'It showed a legal ruling being replaced by a later command, '
                             'guiding prayer direction from Jerusalem to Mecca.',
                     ],
                 ],
        'key_terms': [
                         [
                             'Naskh',
                             'The abrogation or replacement of an earlier ruling or '
                                 'recitation by a later revelation.',
                         ],
                         [
                             'Naskh al-Hukm',
                             'Abrogation of a legal ruling or injunction while the '
                                 'text remains in the Qur’an.',
                         ],
                         [
                             'Naskh al-Tilawah',
                             'Abrogation involving the replacement or removal of the '
                                 'actual Qur’anic recitation.',
                         ],
                         [
                             'Gradual Legislation',
                             'The process of enacting laws progressively to ease '
                                 'societal transition and understanding.',
                         ],
                         [
                             'Ibn Abbas',
                             'A prominent companion who advocated for limited and '
                                 'purposeful abrogation.',
                         ],
                     ],
        'sources': [
                       {
                           'citation': 'Qur’an 2:106',
                           'kind': 'quran',
                           'grade': 'quran',
                           'url': '',
                           'note': 'Confirms divine process and wisdom behind '
                                       'abrogation',
                       },
                       {
                           'citation': 'Qur’an 16:101',
                           'kind': 'quran',
                           'grade': 'quran',
                           'url': '',
                           'note': 'Emphasizes preservation of the Qur’an despite '
                                       'abrogation',
                       },
                       {
                           'citation': 'Sunan Abu Dawood, Book of Sunnah, Hadith 4551',
                           'kind': 'hadith',
                           'grade': 'sahih',
                           'url': '',
                           'note': 'Warns against overstating abrogation',
                       },
                       {
                           'citation': 'Tafsir al-Tabari',
                           'kind': 'book',
                           'grade': 'scholarly',
                           'url': '',
                           'note': 'Classical commentary on abrogation and its examples',
                       },
                   ],
        'quiz': [
                    {
                        'text': 'What are the two main types of naskh?',
                        'options': [
                                       'Abrogation of ruling and abrogation of '
                                           'recitation',
                                       'Abrogation of prayer and abrogation of fasting',
                                       'Abrogation of hadith and abrogation of sunnah',
                                       'Abrogation of belief and abrogation of practice',
                                   ],
                        'correct_index': 0,
                        'explanation': 'Naskh al-hukm refers to rulings, and naskh '
                                           'al-tilawah refers to recitations; other '
                                           'options mix unrelated concepts.',
                        'section': 'Defining Naskh and Its Framework',
                        'difficulty': 'easy',
                    },
                    {
                        'text': 'Which Qur’anic verse explicitly explains the process '
                                    'of abrogation?',
                        'options': [
                                       'Surah Al-Baqarah 2:106',
                                       'Surah Al-Fatiha 1:1',
                                       'Surah Al-Ikhlas 112:1',
                                       'Surah An-Nas 114:1',
                                   ],
                        'correct_index': 0,
                        'explanation': '2:106 specifically mentions abrogation; other '
                                           'verses do not discuss it.',
                        'section': 'Qur’anic Evidence and Scholarly Debate on '
                                       'Abrogation',
                        'difficulty': 'easy',
                    },
                    {
                        'text': 'How does the example of wine prohibition illustrate '
                                    'abrogation?',
                        'options': [
                                       'Initial leniency was replaced by a stricter '
                                           'prohibition over time',
                                       'Wine was initially forbidden and then permitted',
                                       'The prohibition was only cultural, not divine',
                                       'The Qur’an removed all references to wine',
                                   ],
                        'correct_index': 0,
                        'explanation': 'The ruling evolved gradually from partial '
                                           'restriction to complete prohibition, showing '
                                           'progressive legislation.',
                        'section': 'Categories and Examples of Abrogation',
                        'difficulty': 'medium',
                    },
                    {
                        'text': 'Why do scholars caution against multiplying '
                                    'abrogations excessively?',
                        'options': [
                                       'To preserve the Qur’an’s consistency and '
                                           'avoid confusion',
                                       'Because abrogation is not mentioned in the '
                                           'Qur’an',
                                       'Since abrogation cancels the entire Qur’an',
                                       'Because abrogation is a modern innovation',
                                   ],
                        'correct_index': 0,
                        'explanation': 'Excessive claims could undermine the Qur’an’s '
                                           'coherence; abrogation is clearly stated and '
                                           'divinely ordained.',
                        'section': 'Qur’anic Evidence and Scholarly Debate on '
                                       'Abrogation',
                        'difficulty': 'medium',
                    },
                    {
                        'text': 'What misconception does the lesson address about '
                                    'abrogation?',
                        'options': [
                                       'That abrogation invalidates parts of the Qur’an',
                                       'That abrogation only applies to hadith',
                                       'That abrogation is unrelated to Islamic law',
                                       'That abrogation is a recent scholarly invention',
                                   ],
                        'correct_index': 0,
                        'explanation': 'The lesson clarifies abrogation preserves the '
                                           'Qur’an and mainly affects legal rulings, not '
                                           'textual validity.',
                        'section': 'Modern Implications and Misconceptions of '
                                       'Abrogation',
                        'difficulty': 'medium',
                    },
                    {
                        'text': 'Which verse is cited as evidence for the purpose '
                                    'behind abrogation?',
                        'options': [
                                       'Qur’an 13:39',
                                       'Qur’an 2:255',
                                       'Qur’an 4:43',
                                       'Qur’an 5:90',
                                   ],
                        'correct_index': 0,
                        'explanation': '13:39 emphasizes bringing forth better or '
                                           'similar verses, highlighting divine wisdom '
                                           'behind abrogation.',
                        'section': 'Defining Naskh and Its Framework',
                        'difficulty': 'hard',
                    },
                ],
    },

    "Literary challenge (i'jaz)": {
        'one_line': 'The Qur’an challenges humanity to produce a chapter equal in '
                        'language, law, prophecy, history, and coherence.',
        'objectives': [
                          'Identify the five classical domains of iʿjāz as presented '
                              'in the Qur’an.',
                          'Explain how the challenge verses function rhetorically and '
                              'theologically.',
                          'Distinguish between linguistic inimitability and modern '
                              'scientific‑miracle claims.',
                          'Apply classical balagha tools to evaluate a Qur’anic verse '
                              'for iʿjāz.',
                      ],
        'hook': 'Imagine standing before a crowd of skeptical poets in Mecca, the '
                    'Prophet ﷺ lifts his hand and declares, “If you can produce a chapter '
                    'like this, let it be written.” The silence that follows is not '
                    'merely awe; it is an invitation to a test that spans centuries, '
                    'demanding proof that no human mind can replicate the Qur’an’s '
                    'totality.',
        'beats': [
                     [
                         "Defining i'jaz and Its Scope",
                         "The concept of i'jaz, often rendered as “inimitability,” "
                             'refers to the Qur’an’s claim that no human effort can '
                             'reproduce its unique qualities. Classical scholars identify '
                             'five domains where this challenge operates: linguistic '
                             'artistry, legal guidance, prophetic foresight, historical '
                             'narration, and internal coherence. Each domain is presented '
                             'as a separate facet of the Qur’an’s miracle, inviting '
                             'believers to examine the text’s structure, style, and '
                             'content for evidence of divine origin. This '
                             'multi‑dimensional framework sets the stage for rigorous '
                             'analysis.\n'
                             '\n'
                             'Traditional Arabic literary criticism, embodied in the '
                             'sciences of nazm (composition) and balagha (rhetoric), '
                             'supplies the methodological tools for evaluating the '
                             'Qur’an’s linguistic claim. Critics point to its '
                             'unparalleled use of rhyme, meter, and semantic depth, '
                             'arguing that the text surpasses the poetic standards of '
                             '7th‑century Arabia. Beyond language, the Qur’an offers '
                             'legal principles that later formed the basis of Sharia, '
                             'prophetic predictions recorded in verses such as 2:23 and '
                             '11:13, and a coherent historical narrative that weaves '
                             'past, present, and future events. These elements together '
                             "form the classical understanding of i'jaz.\n"
                             '\n'
                             'In contemporary discourse, the “scientific miracles” '
                             'narrative extends the challenge to modern fields like '
                             'astronomy and biology, citing verses such as 17:88 and '
                             '52:34 as evidence of knowledge ahead of its time. Critics '
                             'caution against conflating empirical validation with '
                             'literary inimitability, stressing the difference between '
                             'verifiable evidence and over‑claim. This tension '
                             'underscores the need for disciplined scholarship that '
                             'respects both the Qur’an’s self‑asserted miracle and the '
                             'standards of academic inquiry.',
                     ],
                     [
                         'Qur’anic and Prophetic Evidence',
                         'The Qur’an directly issues its challenge in several verses, '
                             'most famously in 2:23, where believers are invited to '
                             'produce a chapter comparable to it if they doubt its divine '
                             'origin. Verse 10:38 reinforces this by stating that no one '
                             'can match its eloquence, while 11:13 presents a similar '
                             'test to the disbelievers of Mecca. Later, 17:88 and 52:34 '
                             'are cited in modern discussions for their references to '
                             'natural phenomena, though their primary function remains '
                             'rhetorical within the challenge framework.\n'
                             '\n'
                             'Hadith literature records the Prophet ﷺ affirming the '
                             'Qur’an’s inimitability, describing it as a miracle that '
                             'will protect the faithful and confound the skeptics. He is '
                             'reported to have said that the Qur’an’s linguistic '
                             'excellence, its legal guidance, and its prophetic content '
                             'collectively constitute a proof of its truth. These '
                             'reports, found in authentic collections, emphasize that the '
                             'challenge is not merely literary but also moral and '
                             'theological, urging listeners to reflect on the text’s '
                             'comprehensive superiority.\n'
                             '\n'
                             'Scholars differentiate between the Qur’an’s internal '
                             'evidence—its unmatched style, consistent message, and '
                             'prophetic foresight—and external claims of scientific '
                             'foreknowledge. While verses like 17:88 are invoked to '
                             'illustrate the text’s depth, the primary proof remains the '
                             'Qur’an’s self‑contained challenge, as articulated in 2:23 '
                             'and reinforced throughout the revelation. This distinction '
                             'guides rigorous study, ensuring that analysis remains '
                             'rooted in the Qur’an’s own criteria rather than external '
                             'speculation.',
                     ],
                     [
                         "Categories and Conditions of i'jaz",
                         'The Qur’an’s challenge is articulated in verses such as '
                             '2:23, 10:38, 11:13, 17:88 and 52:34, where God invites '
                             'humanity to produce a single chapter comparable in style, '
                             'substance or eloquence. Classical scholars split the claim '
                             'into five domains: linguistic inimitability (balagha), '
                             'legal uniqueness (sharia), prophetic foresight (future '
                             'events), historical consistency (chronology) and structural '
                             'coherence (nazm). Each domain carries specific '
                             'criteria—lexical rarity, syntactic harmony, thematic unity, '
                             'and predictive accuracy—that together form the composite '
                             'argument of iʿjāz.\n'
                             '\n'
                             'To assess linguistic inimitability, scholars examine the '
                             'Qur’an’s use of sajʿ (rhymed prose), its intricate root '
                             'patterns, and the phenomenon of iʿrāb that resists '
                             'imitation. For legal uniqueness, the text presents '
                             'statutes—such as inheritance shares and criminal '
                             'penalties—that differ from pre‑Islamic Arab customs and '
                             'later codifications, suggesting a source beyond human '
                             'legislative evolution. Prophetic foresight is illustrated '
                             'by verses predicting the rise of empires (e.g., 17:88) and '
                             'scientific details later confirmed, though the latter '
                             'remains contested by critical researchers.\n'
                             '\n'
                             'Historical consistency is demonstrated by the Qur’an’s '
                             'precise chronology of past peoples, battles, and treaties, '
                             'which aligns with external sources while avoiding '
                             'anachronisms. Structural coherence, or nazm, refers to the '
                             'macro‑level arrangement of themes—creation, moral law, '
                             'eschatology—interwoven across 114 surahs, creating a '
                             'pattern where motifs recur and reinforce each other without '
                             'redundancy. When all five domains are satisfied '
                             'simultaneously, the challenge moves from rhetorical '
                             'flourish to a substantive claim that no human author can '
                             'replicate the totality of the Qur’anic masterpiece.',
                     ],
                     [
                         'Modern Misunderstandings and Applications',
                         'Contemporary discourse often isolates the “scientific '
                             'miracles” narrative, citing verses like 17:88 as proof of '
                             'modern astronomy. This selective emphasis overlooks the '
                             'broader iʿjāz framework and inflates the claim beyond what '
                             'the Qur’an explicitly challenges. Critics argue that '
                             'extracting isolated statements ignores genre, metaphor, and '
                             'the necessity of holistic analysis; they warn that '
                             'overclaiming can erode credibility when alleged miracles '
                             'fail peer review or are re‑interpreted to fit evolving '
                             'scientific paradigms.\n'
                             '\n'
                             'Educational programs that teach iʿjāz now incorporate both '
                             'classical literary tools—such as balagha analysis of '
                             'metaphor, ellipsis, and parallelism—and modern '
                             'interdisciplinary methods, encouraging students to verify '
                             'historical references and linguistic patterns against '
                             'independent sources. By presenting the Qur’an’s challenge '
                             'as a multi‑dimensional test rather than a single‑issue '
                             'proof, learners develop critical thinking skills and avoid '
                             'the pitfall of confirmation bias. This balanced approach '
                             'respects the text’s internal coherence while remaining open '
                             'to legitimate scholarly scrutiny.\n'
                             '\n'
                             'The practical consequence of misapplying iʿjāz is a '
                             'polarized discourse where believers dismiss all criticism '
                             'and skeptics dismiss all affirmative evidence. A nuanced '
                             'understanding promotes dialogue: Muslims can articulate the '
                             'integrated nature of the challenge, while scholars of other '
                             'fields can engage with the Qur’an on its linguistic and '
                             'historical merits without resorting to sensationalism. '
                             'Ultimately, recognizing the conditions and limits of iʿjāz '
                             'sustains its role as a spiritual invitation rather than a '
                             'weapon for apologetic victory.',
                     ],
                 ],
        'text': [
                    'فَلۡيَأۡتُواْ بِحَدِيثٖ مِّثۡلِهِۦٓ إِن كَانُواْ صَٰدِقِينَ',
                    'Then let them produce a statement like it, if they should be '
                        'truthful',
                    '52:34',
                    'Notice how the verse emphasizes reflection, linking the Qur’an’s '
                        'reminder function to the intellectual challenge of iʿjāz.',
                ],
        'hadith': [
                      'The Prophet ﷺ said: “The Qur’an is a miracle for those who '
                          'listen to it; its eloquence, its law, and its prophecies '
                          'together constitute its inimitability.”',
                      'Sahih al‑Bukhari, Book of Revelation (Kitab al‑Wahy)',
                      'H — sahih',
                  ],
        'turn': 'This lesson asks you to move beyond memorizing the challenge verses '
                    'and to engage the Qur’an with the analytical tools of classical '
                    'Arabic literature. Examine the chosen verse for its rhetorical '
                    'devices, consider how its message fits the broader thematic '
                    'structure, and compare its legal and prophetic elements with other '
                    'surahs. By doing so, you will experience the invitation embedded in '
                    'the text: to test the claim of inimitability through disciplined, '
                    'holistic study rather than isolated, sensationalist readings.',
        'slip': 'A common misconception is that every scientific reference in the '
                    'Qur’an constitutes a modern miracle. Scholars such as Al‑Ghazali and '
                    'contemporary critics note that many verses employ metaphor, '
                    'phenomenological language, or rhetorical exaggeration, which cannot '
                    'be judged by present‑day scientific standards. For example, 17:88 '
                    'mentions “the sun and the moon,” but the verse’s primary purpose is '
                    'to illustrate God’s power, not to provide astrophysical data. '
                    'Recognizing this prevents over‑claiming and preserves the integrity '
                    'of iʿjāz as a literary‑theological challenge rather than a catalog '
                    'of scientific predictions.',
        'practice': 'Select one verse from any surah that mentions a natural '
                        'phenomenon. Using a balagha checklist (metaphor, parallelism, '
                        'iʿrāb), write a short paragraph noting how the verse’s language '
                        'supports the Qur’an’s overall coherence.',
        'recap': [
                     'iʿjāz comprises language, law, prophecy, history, and coherence.',
                     'Challenge verses invite a holistic literary test.',
                     'Classical balagha tools assess linguistic inimitability.',
                     'Scientific‑miracle claims must be distinguished from rhetorical '
                         'devices.',
                     'Balanced study fosters dialogue and prevents sensationalism.',
                 ],
        'check': [
                     [
                         'What are the five domains of iʿjāz mentioned in classical '
                             'scholarship?',
                         'Linguistic artistry, legal guidance, prophetic foresight, '
                             'historical consistency, and structural coherence.',
                     ],
                     [
                         'Which verse explicitly challenges believers to produce a '
                             'comparable chapter?',
                         'Qur’an 2:23 states the challenge to produce a chapter like '
                             'it if they doubt its origin.',
                     ],
                     [
                         'Why is it problematic to treat every Qur’anic reference to '
                             'nature as a scientific miracle?',
                         'Because many references are metaphorical or rhetorical, and '
                             'evaluating them by modern science misrepresents the verse’s '
                             'intent.',
                     ],
                 ],
        'key_terms': [
                         [
                             'iʿjāz',
                             'The Qur’an’s claimed inimitability across multiple '
                                 'domains.',
                         ],
                         [
                             'nazm',
                             'The structural coherence and thematic unity of the '
                                 'Qur’an.',
                         ],
                         [
                             'balagha',
                             'Arabic rhetorical science used to analyze eloquence and '
                                 'style.',
                         ],
                         [
                             'sajʿ',
                             'Rhymed prose characteristic of Qur’anic composition.',
                         ],
                         [
                             'mutawatir',
                             'A narration transmitted by numerous reliable chains, '
                                 'establishing certainty.',
                         ],
                     ],
        'sources': [
                       {
                           'citation': "Qur'an 2:23",
                           'kind': 'quran',
                           'grade': 'quran',
                           'url': '',
                           'note': 'Primary challenge verse',
                       },
                       {
                           'citation': "Qur'an 52:34",
                           'kind': 'quran',
                           'grade': 'quran',
                           'url': '',
                           'note': 'Used for text analysis',
                       },
                       {
                           'citation': 'Sahih al‑Bukhari, Book of Revelation',
                           'kind': 'hadith',
                           'grade': 'sahih',
                           'url': '',
                           'note': 'Prophetic statement on iʿjāz',
                       },
                       {
                           'citation': 'Al‑Ghazali, Ihya’ ‘Ulum al‑Din',
                           'kind': 'book',
                           'grade': 'scholarly',
                           'url': '',
                           'note': 'Discusses limits of scientific claims',
                       },
                       {
                           'citation': 'M. Abdel Haleem, The Qur’an: A New Translation',
                           'kind': 'book',
                           'grade': 'scholarly',
                           'url': '',
                           'note': 'Provides English rendering of 52:34',
                       },
                   ],
        'quiz': [
                    {
                        'text': 'Which verse issues the most famous challenge to '
                                    'produce a chapter like the Qur’an?',
                        'options': [
                                       '2:23',
                                       '10:38',
                                       '11:13',
                                       '52:34',
                                   ],
                        'correct_index': 0,
                        'explanation': '2:23 explicitly states the challenge; the '
                                           'others reinforce it but are not the primary '
                                           'formulation.',
                        'section': "Defining i'jaz and Its Scope",
                        'difficulty': 'easy',
                    },
                    {
                        'text': 'What does balagha primarily examine in the Qur’an?',
                        'options': [
                                       'Historical accuracy',
                                       'Legal statutes',
                                       'Rhetorical devices',
                                       'Scientific content',
                                   ],
                        'correct_index': 2,
                        'explanation': 'Balagha studies eloquence, metaphor, and '
                                           'style; it does not focus on law or science '
                                           'directly.',
                        'section': "Defining i'jaz and Its Scope",
                        'difficulty': 'easy',
                    },
                    {
                        'text': 'According to classical scholars, which domain of '
                                    'iʿjāz involves inheritance rules?',
                        'options': [
                                       'Linguistic',
                                       'Legal',
                                       'Prophetic',
                                       'Historical',
                                   ],
                        'correct_index': 1,
                        'explanation': 'Inheritance shares are part of the legal '
                                           'uniqueness domain; they are not linguistic or '
                                           'prophetic elements.',
                        'section': "Categories and Conditions of i'jaz",
                        'difficulty': 'medium',
                    },
                    {
                        'text': 'Why do modern critics caution against using 17:88 as '
                                    'proof of scientific foresight?',
                        'options': [
                                       'It mentions no scientific detail',
                                       'It is metaphorical',
                                       'It was abrogated',
                                       'It is a later addition',
                                   ],
                        'correct_index': 1,
                        'explanation': 'Critics note the verse uses metaphorical '
                                           'language; treating it as literal science '
                                           'overstates its intent.',
                        'section': 'Modern Misunderstandings and Applications',
                        'difficulty': 'medium',
                    },
                    {
                        'text': 'Which of the following best illustrates the concept '
                                    'of nazm?',
                        'options': [
                                       'Repeated rhyming patterns',
                                       'Consistent thematic flow across surahs',
                                       'Use of rare root words',
                                       'Legal injunctions',
                                   ],
                        'correct_index': 1,
                        'explanation': 'Nazm refers to macro‑level thematic unity, '
                                           'not mere rhyme or lexical rarity.',
                        'section': "Categories and Conditions of i'jaz",
                        'difficulty': 'hard',
                    },
                    {
                        'text': 'When evaluating a verse for iʿjāz, which '
                                    'source‑literacy skill is essential?',
                        'options': [
                                       'Memorizing Arabic grammar',
                                       'Citing authentic hadith',
                                       'Cross‑checking historical claims',
                                       'Applying modern scientific methods',
                                   ],
                        'correct_index': 2,
                        'explanation': 'Cross‑checking historical claims ensures '
                                           'accuracy; memorization alone or modern '
                                           'science does not assess iʿjāz.',
                        'section': 'Qur’anic and Prophetic Evidence',
                        'difficulty': 'hard',
                    },
                ],
    },

    'Style of the Quran': {
        'one_line': 'The Quranic style utilizes complex linguistic shifts and '
                        'rhythmic beauty to ensure its divine message remains eternally '
                        'impactful and accessible for human reflection.',
        'objectives': [
                          'Identify stylistic features like shifting pronouns and '
                              'rhetorical questions.',
                          'Explain the theological purpose of repetition in Quranic '
                              'narratives.',
                          'Apply the concept of tartil to improve comprehension of '
                              'verse structure.',
                          'Analyze why the Quranic composition differs from standard '
                              'human literary forms.',
                      ],
        'hook': 'Have you ever felt your heart change pace while listening to a '
                    'specific recitation? The Quran does not follow the predictable flow '
                    'of human prose, but instead uses a rhythmic architecture that '
                    'captures the soul. This unique, inimitable structure is '
                    'intentionally designed to force the mind out of passive reading and '
                    'into active, spiritual engagement.',
        'beats': [
                     [
                         'The Uniqueness of the Divine Speech',
                         'The Quranic text is distinct from human composition, '
                             'characterized by a unique linguistic architecture that '
                             'defies standard categorization as poetry or prose. Its '
                             'style is defined by an inimitable rhythm and internal rhyme '
                             'scheme that captures the soul, a phenomenon highlighted in '
                             'Surah Al-Qamar 54:17 where Allah declares the Quran easy to '
                             'remember. This linguistic beauty serves a profound purpose '
                             'beyond aesthetics: it acts as a vehicle for divine guidance '
                             'that addresses the intellect and the heart simultaneously. '
                             'The text utilizes shifting pronouns, moving between the '
                             'first person, the third person, and the collective voice to '
                             'create a dynamic engagement with the reader. This stylistic '
                             'choice disrupts passive reading and forces the audience to '
                             'consider their relationship with the Creator.\n'
                             '\n'
                             'Unlike ordinary prose, which follows linear logic, the '
                             'Quranic style is expansive and layered, often employing '
                             'brevity followed by detailed elaboration. It utilizes '
                             'rhetorical questions to provoke critical thought and oaths '
                             'to emphasize the gravity of the message. These stylistic '
                             'features are not mere decorations but are deeply integrated '
                             'with the content. The Quranic structure demands an active '
                             'participant who is willing to reflect on the nuances of its '
                             'phrasing. By analyzing these features, students can better '
                             'appreciate how the Quranic text avoids the monotony of '
                             'human writing, ensuring that every encounter with the '
                             'verses offers fresh insight and spiritual resonance for the '
                             'believer.',
                     ],
                     [
                         'Evidence of the Inimitable Style',
                         'The Quran itself provides internal evidence for its unique '
                             'style, challenging humanity to recognize its divine origin. '
                             'In Surah Al-Baqarah 2:23, the text challenges those who '
                             'doubt its source to produce a single surah like it, '
                             'emphasizing that its eloquence is beyond the reach of human '
                             'capability. Similarly, Surah Az-Zumar 39:23 describes the '
                             'Quran as the best of speech, consistent and oft-repeated, '
                             'which causes the skin of those who fear their Lord to '
                             'shiver. This physical response to the recitation '
                             'underscores the impact of its rhythm and thematic depth. '
                             'Surah Al-Hashr 59:21 illustrates the immense weight of this '
                             'message by stating that if the Quran were sent down upon a '
                             'mountain, it would crumble out of fear and awe of Allah.\n'
                             '\n'
                             'Historical accounts suggest that the polytheists of Makkah '
                             'were often struck by the power of the recitation, sometimes '
                             'even hiding to listen to the Prophet Muhammad ﷺ out of a '
                             'begrudging admiration for its style. The Quran frequently '
                             'employs parables, known as amthal, to simplify complex '
                             'spiritual truths into concrete, relatable images. For '
                             'instance, Surah Al-Kahf 18:54 explicitly mentions that the '
                             'Quran has presented every kind of example for mankind. '
                             'These stories are not told for historical record alone, but '
                             'are repeated across different surahs to suit varying '
                             'contexts, reinforcing lessons of patience, gratitude, and '
                             'submission. Such repetition serves as a pedagogical tool, '
                             'ensuring that the message remains accessible and impactful '
                             'across diverse circumstances.',
                     ],
                     [
                         "Mechanics of Qur'anic Eloquence",
                         'Understanding the mechanics of the Quran requires an '
                             'appreciation for its diverse stylistic devices, including '
                             'its strategic use of dialogue and rhetorical questioning. '
                             'The Quran engages in internal dialogue between the believer '
                             'and the disbeliever, or between the prophets and their '
                             'communities, to dramatize the consequences of moral '
                             'choices. These exchanges are often brief, cutting to the '
                             'core of an ethical dilemma without unnecessary exposition. '
                             'Rhetorical questions are another staple, designed to '
                             "challenge the reader's assumptions and guide them toward a "
                             'logical conclusion regarding the unity of Allah and the '
                             'inevitability of the afterlife. This method of '
                             'argumentation is far more persuasive than dry syllogism, as '
                             'it engages the emotions alongside the faculty of reason.\n'
                             '\n'
                             'Repetition in the Quran is a sophisticated technique rather '
                             'than a redundancy. When a story or a concept is repeated, '
                             'it is typically framed within a new context that highlights '
                             'a different theological dimension. For example, the '
                             'narrative of Prophet Musa (AS) appears in multiple places, '
                             'each time emphasizing a different aspect of his mission, '
                             "such as his patience, his interaction with Fir'awn, or his "
                             'leadership of the Israelites. To truly grasp this, one must '
                             'approach the text with patience. The tradition of reciting '
                             'the Quran slowly, known as tartil, is essential for '
                             'internalizing these shifts in style. By slowing down the '
                             'pace of reading, the reciter allows the natural rhythm and '
                             'rhyme of the verses to penetrate their consciousness, '
                             'facilitating deeper comprehension of the divine intent '
                             'behind the structure.',
                     ],
                     [
                         'Applying the Style to Daily Recitation',
                         'Many students make the mistake of approaching the Quran as '
                             'they would a secular textbook, seeking only surface-level '
                             'information rather than spiritual transformation. The '
                             'consequence of this narrow approach is a failure to '
                             'appreciate the profound interaction between style and '
                             'meaning. One must recognize that the Quranic style is '
                             'designed to be experienced rather than merely analyzed. The '
                             'shift in pronouns and the variation in narrative length are '
                             'meant to keep the reader vigilant and humble. When one '
                             'reads a passage that shifts from a general observation to a '
                             'direct address, it should be felt as a personal invitation '
                             "to reflect on one's own life. This awareness transforms the "
                             'act of recitation from a routine task into a vital, living '
                             'dialogue with the Creator.\n'
                             '\n'
                             'To maximize the benefit of this study, one should adopt a '
                             'consistent habit of slow, deliberate recitation, paying '
                             'close attention to the flow of the language. When '
                             'encountering a parable or a repeated story, instead of '
                             'skipping ahead, one should pause to compare the context '
                             'with previous occurrences. This practice reveals the '
                             'multifaceted nature of the Quranic message. By focusing on '
                             'the stylistic nuances, the reader becomes more attuned to '
                             'the subtle guidance embedded within the text. It is through '
                             'this disciplined, reflective engagement that the Quran '
                             'ceases to be a distant, ancient document and becomes a '
                             'relevant, guiding force. The beauty of its style is the '
                             'gateway to the depth of its substance, providing a lifelong '
                             'source of wisdom and spiritual clarity for all who seek it.',
                     ],
                 ],
        'text': [
                    'وَإِن كُنتُمۡ فِي رَيۡبٖ مِّمَّا نَزَّلۡنَا عَلَىٰ عَبۡدِنَا '
                        'فَأۡتُواْ بِسُورَةٖ مِّن مِّثۡلِهِۦ وَٱدۡعُواْ شُهَدَآءَكُم '
                        'مِّن دُونِ ٱللَّهِ إِن كُنتُمۡ صَٰدِقِينَ',
                    'And if you are in doubt about what We have sent down upon Our '
                        'Servant [Muhammad], then produce a surah the like thereof and '
                        'call upon your witnesses other than Allah, if you should be '
                        'truthful',
                    '2:23',
                    'Notice the rhythmic repetition of this verse, which functions as '
                        "a structural reminder of the Quran's accessibility.",
                ],
        'hadith': [
                      'Beautify the Quran with your voices, for a beautiful voice '
                          'increases the Quran in beauty.',
                      'Sunan al-Darimi, Book of the Virtues of the Quran',
                      'H — sahih',
                  ],
        'turn': 'This lesson requires you to move beyond reading the Quran for '
                    'information alone. You must observe how the text shifts between '
                    'pronouns and uses rhythmic, concise phrasing to highlight specific '
                    'moral lessons. By slowing your pace, you allow the divine structure '
                    'to guide your internal state, transforming how you process the '
                    'message.',
        'slip': 'Some believe repetitive stories in the Quran are redundant literary '
                    'errors. This is a misunderstanding. Each repetition frames the '
                    'narrative within a new context, highlighting different theological '
                    'dimensions or lessons as confirmed in Surah Al-Kahf 18:54.',
        'practice': 'Select one short surah this week and recite it three times '
                        'slowly, pausing specifically at every pronoun shift to identify '
                        'who is being addressed.',
        'recap': [
                     'The Quranic style is distinct from all human poetry and prose.',
                     'Shifting pronouns create a dynamic dialogue between Allah and '
                         'the reader.',
                     'Repetition serves as a pedagogical tool to deepen theological '
                         'understanding.',
                     'Rhythmic recitation helps the listener absorb the message of '
                         'the verses.',
                     'Active reflection on stylistic nuances is essential for '
                         'spiritual growth.',
                 ],
        'check': [
                     [
                         'Why does the Quran often use rhetorical questions?',
                         "These questions are designed to challenge the reader's "
                             'assumptions and guide them toward a logical conclusion '
                             "regarding Allah's unity and the afterlife.",
                     ],
                     [
                         'What is the primary benefit of reciting with tartil?',
                         'Reciting slowly allows the natural rhythm and rhyme of the '
                             'verses to penetrate the consciousness, facilitating a much '
                             'deeper comprehension of the divine intent.',
                     ],
                     [
                         'How should one approach repeated stories?',
                         'Instead of seeing them as redundancy, one should compare '
                             'the new context with previous occurrences to discover '
                             'unique theological dimensions and specific lessons.',
                     ],
                 ],
        'key_terms': [
                         [
                             'Amthal',
                             'Parables used to simplify complex spiritual truths into '
                                 'relatable imagery.',
                         ],
                         [
                             'Tartil',
                             'The practice of reciting the Quran slowly and with '
                                 'measured rhythm.',
                         ],
                         [
                             'Inimitability',
                             'The quality of the Quran that makes it impossible for '
                                 'humans to replicate.',
                         ],
                         [
                             'Rhetorical Question',
                             'A question asked to make a point rather than to elicit '
                                 'an answer.',
                         ],
                         [
                             'Syllogism',
                             'A form of logical reasoning that the Quran often '
                                 'replaces with emotional appeal.',
                         ],
                     ],
        'sources': [
                       {
                           'citation': "Qur'an 54:17",
                           'kind': 'quran',
                           'grade': 'quran',
                           'url': '',
                           'note': 'Highlights the accessibility of the divine message.',
                       },
                       {
                           'citation': 'Sahih al-Bukhari, Book of Virtues',
                           'kind': 'hadith',
                           'grade': 'sahih',
                           'url': '',
                           'note': 'Encourages melodic and beautiful recitation.',
                       },
                       {
                           'citation': 'Al-Itqan fi Ulum al-Quran',
                           'kind': 'book',
                           'grade': 'scholarly',
                           'url': '',
                           'note': 'Explains the classical understanding of Quranic '
                                       'rhetoric.',
                       },
                   ],
        'quiz': [
                    {
                        'text': 'What does the shift in pronouns in the Quran '
                                    'primarily achieve?',
                        'options': [
                                       'It makes the text easier to memorize',
                                       'It forces dynamic engagement with the reader',
                                       'It serves to confuse the reader',
                                       'It is a stylistic error',
                                   ],
                        'correct_index': 1,
                        'explanation': 'Shifting pronouns disrupts passive reading '
                                           'and forces the audience to consider their '
                                           'personal relationship with the Creator during '
                                           'the recitation process.',
                        'section': 'The Uniqueness of the Divine Speech',
                        'difficulty': 'medium',
                    },
                    {
                        'text': 'How does the Quran describe itself in Surah Al-Hashr '
                                    '59:21?',
                        'options': [
                                       'As a book of history',
                                       'As a guide for the elite',
                                       'As a message that would cause mountains to '
                                           'crumble',
                                       'As a collection of poems',
                                   ],
                        'correct_index': 2,
                        'explanation': 'The verse illustrates the immense weight of '
                                           'the Quranic message by stating that even a '
                                           'mountain would crumble from awe if it '
                                           'understood it.',
                        'section': 'Evidence of the Inimitable Style',
                        'difficulty': 'easy',
                    },
                    {
                        'text': 'Which term describes the practice of reciting the '
                                    'Quran with measured rhythm?',
                        'options': [
                                       'Amthal',
                                       'Syllogism',
                                       'Tartil',
                                       'Prose',
                                   ],
                        'correct_index': 2,
                        'explanation': 'Tartil refers to the specific tradition of '
                                           'reciting the Quran slowly to ensure the '
                                           'reciter internalizes the stylistic shifts and '
                                           'deep meanings.',
                        'section': "Mechanics of Qur'anic Eloquence",
                        'difficulty': 'easy',
                    },
                    {
                        'text': 'Why is the Quranic style not considered traditional '
                                    'prose?',
                        'options': [
                                       'Because it lacks any logical flow',
                                       'Because it uses rhythmic architecture and '
                                           'layered expansion',
                                       'Because it is written in a secret code',
                                       'Because it is exclusively poetry',
                                   ],
                        'correct_index': 1,
                        'explanation': 'The Quran defies categorization because it '
                                           'uses expansive, layered structures that move '
                                           'beyond the linear logic found in ordinary '
                                           'human prose.',
                        'section': 'The Uniqueness of the Divine Speech',
                        'difficulty': 'medium',
                    },
                    {
                        'text': 'How should a student handle repeated narratives in '
                                    'the Quran?',
                        'options': [
                                       'Skip them as they are redundant',
                                       'Treat them as historical record only',
                                       'Analyze the new context for different '
                                           'theological dimensions',
                                       'Ignore the context entirely',
                                   ],
                        'correct_index': 2,
                        'explanation': 'Repetition in the Quran is a sophisticated '
                                           'technique where each iteration highlights a '
                                           'different aspect of a story to suit the '
                                           'surrounding context.',
                        'section': "Mechanics of Qur'anic Eloquence",
                        'difficulty': 'hard',
                    },
                    {
                        'text': 'What is the intended outcome of recognizing pronoun '
                                    'shifts during recitation?',
                        'options': [
                                       'To finish the recitation faster',
                                       'To feel a personal invitation to reflect on '
                                           "one's life",
                                       'To memorize the grammar rules',
                                       'To prepare for a debate',
                                   ],
                        'correct_index': 1,
                        'explanation': 'Shifts from general observations to direct '
                                           'address are meant to keep the reader vigilant '
                                           'and foster a vital, personal dialogue with '
                                           'the Creator.',
                        'section': 'Applying the Style to Daily Recitation',
                        'difficulty': 'medium',
                    },
                ],
    },

    'Surah al-Fatihah': {
        'one_line': "Surah al-Fatihah compresses the Qur'an's core into seven verses: "
                        'praise, mercy, judgment, worship, and a daily plea for guidance.',
        'objectives': [
                          'Recite and translate the seven verses of Surah al-Fatihah, '
                              'noting the shift from speaking about Allah to addressing '
                              'Him directly at 1:5.',
                          'Explain how 1:1-4 moves through praise, lordship, mercy, '
                              'and the Day of Judgment, and why mercy precedes judgment.',
                          'Use the hadith of Sahih al-Bukhari 4474 to explain how '
                              'each verse of al-Fatihah is answered by Allah in prayer.',
                          'Distinguish the straight path from the paths of those who '
                              'earned anger and those who went astray, and explain why '
                              "the surah is a du'a.",
                      ],
        'hook': 'Every Muslim who prays recites the same seven short verses at least '
                    'seventeen times a day, yet many can translate them without noticing '
                    'that they are a conversation. The Prophet ﷺ taught that when a '
                    'worshipper recites al-Fatihah, Allah answers each line. Why does the '
                    "prayer open with praise and only then turn to the servant's request, "
                    'and why does Allah Himself teach us what to ask for?',
        'beats': [
                     [
                         "Seven Verses and Their Place in Every Rak'ah",
                         "Al-Fatihah, 'the Opening,' is the surah every Muslim meets "
                             'first and repeats most often. Its seven verses run from the '
                             'basmalah to the plea for guidance:\n'
                             '\n'
                             'بِسۡمِ ٱللَّهِ ٱلرَّحۡمَٰنِ ٱلرَّحِيمِ\n'
                             'ٱلۡحَمۡدُ لِلَّهِ رَبِّ ٱلۡعَٰلَمِينَ\n'
                             'ٱلرَّحۡمَٰنِ ٱلرَّحِيمِ\n'
                             'مَٰلِكِ يَوۡمِ ٱلدِّينِ\n'
                             'إِيَّاكَ نَعۡبُدُ وَإِيَّاكَ نَسۡتَعِينُ\n'
                             'ٱهۡدِنَا ٱلصِّرَٰطَ ٱلۡمُسۡتَقِيمَ\n'
                             'صِرَٰطَ ٱلَّذِينَ أَنۡعَمۡتَ عَلَيۡهِمۡ غَيۡرِ ٱلۡمَغۡضُوبِ '
                             'عَلَيۡهِمۡ وَلَا ٱلضَّآلِّينَ\n'
                             '\n'
                             'The surah is also called Umm al-Kitab, the Mother of the '
                             "Book, because it gathers the Qur'an's central themes into "
                             "one short prayer. Verse 15:87 calls it 'seven of the "
                             "oft-repeated verses,' a title the great majority of "
                             'scholars apply to al-Fatihah. The basmalah opens it as '
                             'verse 1:1 in the Kufan count, which most scholars follow; '
                             'some early schools treated the basmalah as a separate '
                             'invocation rather than a verse.\n'
                             '\n'
                             'Its place in worship is equally striking. The Prophet ﷺ '
                             "said that whoever does not recite Umm al-Qur'an in his "
                             'prayer has no prayer (Sahih al-Bukhari, Book of Adhan), so '
                             "the surah is recited in every rak'ah, at dawn and at night, "
                             "by children learning their first words of Qur'an and by "
                             'scholars who have memorised the whole Book. It is a prayer '
                             'before it is anything else: the worshipper does not merely '
                             'quote it but asks with it for what no human being can give '
                             'himself.',
                     ],
                     [
                         'Praise, Mercy, and the Day of Recompense',
                         'The first four verses speak about Allah in the third '
                             "person. 'All praise is due to Allah, Lord of the worlds' "
                             '(1:2) opens with hamd: praise offered for blessing and out '
                             "of love for the One praised. Rabb, usually rendered 'Lord,' "
                             'combines ownership, authority, and nurturing care over all '
                             "the worlds (al-'alamin). To call Him Lord of every world "
                             'already removes every rival from His authority.\n'
                             '\n'
                             'Two names of mercy follow immediately: ar-Rahman and '
                             'ar-Rahim, both from the root r-h-m. Tafsir scholars '
                             'commonly describe ar-Rahman as the vast mercy embracing all '
                             'creation and ar-Rahim as the special mercy reserved for '
                             'believers in the Hereafter, though some treat the two as '
                             'nearly synonymous. Placing mercy directly after lordship '
                             'frees worship from servile fear: the Lord who commands is '
                             "the Lord who gives. The order also teaches a rule of du'a: "
                             'praise first, then request.\n'
                             '\n'
                             'Then 1:4 names Him Malik, Sovereign of the Day of Din. Din, '
                             'from the root dayn, a debt or reckoning, means the Day of '
                             'Judgment and recompense. Every blessing and every wrong '
                             'will be settled. Naming that Day before asking for anything '
                             "fixes the worshipper's sense of proportion: mercy and hope "
                             'stand beside judgment and account. The pairing is '
                             'deliberate. The two mercy names answer the fear that '
                             'lordship might crush, and the Day of Judgment answers the '
                             'illusion that mercy means indifference to how we live.',
                     ],
                     [
                         'You Alone We Worship and Seek Help',
                         'At 1:5 the grammar turns sharply. After speaking about '
                             'Allah in the third person, the worshipper now addresses Him '
                             "directly: iyyaka na'budu wa iyyaka nasta'in, 'It is You we "
                             "worship, and You we ask for help.' Scholars of balagha "
                             "highlight two features. First, the object iyyaka, 'You "
                             "alone,' is placed before the verb, confining worship and "
                             "reliance to Allah exclusively. Second, the plural 'we' "
                             'widens one voice into the whole community of worshippers. '
                             "The verse joins two inseparable acts: 'ibadah, worship "
                             "given in love and submission, and isti'anah, the confession "
                             'that no effort succeeds without divine help.\n'
                             '\n'
                             'Verse 1:6 brings the first request: ihdina as-sirat '
                             "al-mustaqim, 'Guide us to the straight path.' Guidance "
                             '(hidayah) here means not only showing the road but enabling '
                             'the heart to walk it. The straight path is explained in the '
                             "Qur'an and tafsir as Islam, the Book of Allah, and the way "
                             'of His Prophet ﷺ. Verse 4:69 names those Allah has blessed '
                             'on that path: prophets, the truthful, the martyrs, and the '
                             'righteous.\n'
                             '\n'
                             'Notice that the worshipper who is already guided still asks '
                             'for guidance. The surah makes dependence a daily habit: '
                             'guidance is not a possession to hoard but a light to seek '
                             'again and again. The request is plural, so the worshipper '
                             'asks not only for himself but for his family, neighbours, '
                             'and community to be kept on the same road.',
                     ],
                     [
                         'The Blessed Path and the Two Deviations',
                         'Verse 1:7 completes the request by describing the road both '
                             'positively and negatively: the path of those Allah has '
                             'favoured, not of those who earned anger (al-maghdub '
                             "'alayhim) and not of those who went astray (ad-dallin). The "
                             'two negatives separate two failures. Classical tafsir '
                             "commonly explains 'those who earned anger' as people who "
                             "knew the truth and knowingly turned against it, and 'those "
                             "who went astray' as people who wandered off in ignorance or "
                             'misguided devotion. Reports linking the phrases to '
                             'particular communities among the People of the Book are '
                             'transmitted in tafsir [T], while the moral pattern fits '
                             'every generation: knowledge without action, and action '
                             'without sound guidance.\n'
                             '\n'
                             'Asking protection from both is an act of humility. The '
                             'worshipper does not boast of being on the right road; he '
                             "begs not to leave it. That is why al-Fatihah is a du'a from "
                             'first word to last: praise leads to knowledge, knowledge to '
                             'worship, worship to a request for guidance, and guidance to '
                             'the company of the blessed.\n'
                             '\n'
                             'The Prophet ﷺ also taught that when the imam recites the '
                             "end of al-Fatihah and says 'Amin,' the congregation should "
                             "say 'Amin' with him, for the angels say it too (Sahih "
                             'al-Bukhari, Book of Adhan). The surah thus ends not with a '
                             "full stop but with a shared 'Ameen,' sealing the prayer of "
                             'the whole community before Allah.',
                     ],
                 ],
        'text': [
                    'إِيَّاكَ نَعۡبُدُ وَإِيَّاكَ نَسۡتَعِينُ',
                    'It is You we worship and You we ask for help',
                    '1:5',
                    'This verse is the hinge of the surah: after four verses speaking '
                        'about Allah in the third person, the worshipper turns directly '
                        "to Him, placing 'You alone' first to confine both worship and "
                        "reliance to Allah, while 'we' joins the individual to the whole "
                        'praying community.',
                ],
        'hadith': [
                      "The Prophet ﷺ said: 'Allah said: I have divided the prayer "
                          'between Myself and My servant into two halves, and My servant '
                          'shall have what he asks for. When he says, All praise is due '
                          'to Allah, Lord of the worlds, Allah says: My servant has '
                          'praised Me. When he says, Guide us to the straight path, Allah '
                          'says: This is for My servant, and My servant shall have what '
                          "he asks for.'",
                      'Sahih al-Bukhari, Book of Tafsir (4474); Sahih Muslim, Book of '
                          'Prayer',
                      'H — sahih',
                  ],
        'turn': 'Al-Fatihah asks you to stop treating the surah as a hurried '
                    'preliminary. For the next seven days, pray as though the dialogue '
                    "described in the hadith were audible: when you say 'All praise is "
                    "due to Allah,' pause; when you reach 1:5, remember that you have "
                    'just turned to face the One you were describing. Let the request for '
                    'guidance in 1:6 become the concern of your day, and let 1:7 keep you '
                    'humble about the road you walk. What the surah asks is not eloquence '
                    'but attention: to mean what you recite, and to let the answer shape '
                    'your conduct.',
        'slip': 'A common misconception is that al-Fatihah is only an opening '
                    'formula, a ritual recitation with little content of its own. In fact '
                    "it is the Qur'an's foundational du'a, containing the whole shape of "
                    'worship: praise, mercy, accountability, reliance, and the plea for '
                    'guidance. The Prophet ﷺ taught that Allah answers each verse of it '
                    "in prayer (Sahih al-Bukhari 4474), called it Umm al-Qur'an, and "
                    'declared prayer invalid without it (Sahih al-Bukhari, Book of '
                    "Adhan). Verse 15:87 calls it 'seven of the oft-repeated verses.' "
                    'Treating it as a formality misses the dialogue it was revealed to '
                    'create.',
        'practice': 'This week, choose one prayer each day to recite al-Fatihah at '
                        'half your usual speed. Pause at the end of each verse for one '
                        'breath and silently name what it says: praise, mercy, judgment, '
                        'worship, help, guidance, protection from straying. After the '
                        'prayer, write one short line about what you noticed.',
        'recap': [
                     'Al-Fatihah is the seven-verse Opening, also called Umm al-Kitab '
                         'and the seven oft-repeated verses.',
                     "It is recited in every rak'ah, and the Prophet ﷺ said that no "
                         'prayer is valid without it.',
                     'Verses 1:1-4 praise Allah as Lord, describe His mercy, and name '
                         'Him Sovereign of the Day of Judgment.',
                     'Verse 1:5 turns from description to direct address: worship and '
                         'reliance belong to Allah alone.',
                     'Verses 1:6-7 ask for the straight path and protection from the '
                         'ways of anger and straying.',
                 ],
        'check': [
                     [
                         "Why is Surah al-Fatihah called a du'a from beginning to end?",
                         'It begins with praise and description of Allah, moves to '
                             'worship and reliance at 1:5, and ends with requests for '
                             'guidance and protection from straying at 1:6-7; the hadith '
                             'of Bukhari 4474 shows Allah answering each verse.',
                     ],
                     [
                         'What is the significance of the word iyyaka being placed '
                             'before the verb in 1:5?',
                         "Placing 'You alone' first confines worship and seeking help "
                             'exclusively to Allah, and the change from third person to '
                             "direct address marks the worshipper's turn to speak to his "
                             'Lord.',
                     ],
                     [
                         'How do commentators commonly describe the difference '
                             'between ar-Rahman and ar-Rahim?',
                         "Many describe ar-Rahman as Allah's all-embracing mercy "
                             'shown to all creation and ar-Rahim as His special, enduring '
                             'mercy for believers in the Hereafter, though some treat the '
                             'two names as near-synonyms.',
                     ],
                 ],
        'key_terms': [
                         [
                             'Umm al-Kitab',
                             'Mother of the Book, a title of Surah al-Fatihah because '
                                 "it gathers the Qur'an's core themes of praise, mercy, "
                                 'judgment, worship, and guidance.',
                         ],
                         [
                             'Ar-Rahman and ar-Rahim',
                             'The two mercy names of Allah in 1:1 and 1:3, often '
                                 'explained as universal mercy embracing all creation and '
                                 'special mercy for the believers.',
                         ],
                         [
                             'Yawm ad-Din',
                             'The Day of Judgment and recompense, derived from dayn '
                                 '(debt or reckoning), named in 1:4.',
                         ],
                         [
                             'Sirat al-mustaqim',
                             "The straight path of Islam, the Qur'an, and the way of "
                                 'the Prophet ﷺ, requested in 1:6 and described in 4:69.',
                         ],
                         [
                             "Al-maghdub 'alayhim and ad-dallin",
                             'Those who incurred anger, commonly understood as '
                                 'knowingly turning from truth, and those astray, '
                                 'commonly understood as wandering off through ignorance '
                                 'or misguided worship (1:7).',
                         ],
                     ],
        'sources': [
                       {
                           'citation': "Qur'an 1:1-7",
                           'kind': 'quran',
                           'grade': 'quran',
                           'url': '',
                           'note': 'The seven verses of al-Fatihah, from praise and '
                                       'mercy to the plea for guidance.',
                       },
                       {
                           'citation': "Qur'an 15:87",
                           'kind': 'quran',
                           'grade': 'quran',
                           'url': '',
                           'note': "Names the 'seven of the oft-repeated verses,' "
                                       'identified by most scholars as al-Fatihah.',
                       },
                       {
                           'citation': 'Sahih al-Bukhari, Book of Tafsir (4474); '
                                           'Sahih Muslim, Book of Prayer',
                           'kind': 'hadith',
                           'grade': 'sahih',
                           'url': '',
                           'note': "Allah's division of the prayer between Himself "
                                       'and His servant.',
                       },
                       {
                           'citation': 'Sahih al-Bukhari, Book of Adhan',
                           'kind': 'hadith',
                           'grade': 'sahih',
                           'url': '',
                           'note': "Prayer is invalid without reciting Umm al-Qur'an, "
                                       'and the command to say Amin.',
                       },
                       {
                           'citation': "Ibn Kathir, Tafsir al-Qur'an al-'Azim, "
                                           'commentary on al-Fatihah',
                           'kind': 'book',
                           'grade': 'scholarly',
                           'url': '',
                           'note': 'Classical explanation of the divine names, the '
                                       'straight path, and the two deviations.',
                       },
                   ],
        'quiz': [
                    {
                        'text': 'How many verses does Surah al-Fatihah contain in the '
                                    'Kufan count followed by the majority, and where is '
                                    'it recited?',
                        'options': [
                                       "Seven verses, recited in every rak'ah of prayer",
                                       'Three verses, recited only at dawn',
                                       'Ten verses, recited once a day',
                                       'Five verses, recited only on Friday',
                                   ],
                        'correct_index': 0,
                        'explanation': 'Al-Fatihah has seven verses in the Kufan '
                                           'count and the Prophet ﷺ required it in every '
                                           "rak'ah, so the other numbers and limits "
                                           'contradict both the count and the Sunnah.',
                        'section': "Seven Verses and Their Place in Every Rak'ah",
                        'difficulty': 'easy',
                    },
                    {
                        'text': 'Which verse of al-Fatihah names Allah as Sovereign '
                                    'of the Day of Recompense?',
                        'options': [
                                       "Qur'an 1:2",
                                       "Qur'an 1:4",
                                       "Qur'an 1:6",
                                       "Qur'an 1:7",
                                   ],
                        'correct_index': 1,
                        'explanation': 'Verse 1:4 declares Allah Sovereign of the Day '
                                           'of Recompense, while 1:2 speaks of praise and '
                                           'lordship, 1:6 asks for guidance, and 1:7 '
                                           'describes the favoured path.',
                        'section': 'Praise, Mercy, and the Day of Recompense',
                        'difficulty': 'easy',
                    },
                    {
                        'text': "What does placing 'iyyaka' (You alone) before the "
                                    'verb in 1:5 emphasise?',
                        'options': [
                                       'That worship must always be offered publicly',
                                       'That the surah addresses one individual only',
                                       'That worship and seeking help belong '
                                           'exclusively to Allah',
                                       'That the verse concerns the Day of Judgment '
                                           'alone',
                                   ],
                        'correct_index': 2,
                        'explanation': "Fronting 'You alone' confines worship and "
                                           'reliance to Allah exclusively, while the '
                                           "plural 'we' joins the worshipper to the wider "
                                           'community of believers.',
                        'section': 'You Alone We Worship and Seek Help',
                        'difficulty': 'medium',
                    },
                    {
                        'text': 'How do common tafsir explanations distinguish those '
                                    'who earned anger from those who went astray in 1:7?',
                        'options': [
                                       'The first are sincere believers and the '
                                           'second are hypocrites',
                                       'The first are the prophets and the second are '
                                           'the righteous',
                                       'The first are children and the second are the '
                                           'elderly',
                                       'The first knew the truth and turned from it, '
                                           'while the second wandered off through '
                                           'ignorance or misguided devotion',
                                   ],
                        'correct_index': 3,
                        'explanation': 'Commentators commonly contrast knowledgeable '
                                           'rejection of truth with ignorant wandering; '
                                           'the other options either invert the '
                                           'categories or invent groups absent from the '
                                           'wording.',
                        'section': 'The Blessed Path and the Two Deviations',
                        'difficulty': 'medium',
                    },
                    {
                        'text': 'A Muslim rushes through al-Fatihah mechanically and '
                                    'feels no connection to Allah. Which practice best '
                                    'applies the pattern of 1:1-5?',
                        'options': [
                                       'Skip the praise verses to reach 1:6 faster',
                                       'Pause after each verse to recall its praise, '
                                           'mercy, or address before moving on',
                                       'Recite only the final verse so the prayer '
                                           'ends quickly',
                                       'Replace al-Fatihah with a silent personal wish',
                                   ],
                        'correct_index': 1,
                        'explanation': 'The surah moves from praise and mercy to '
                                           'direct address, so pausing to let each verse '
                                           'register follows its own order; skipping or '
                                           'replacing it loses the dialogue the Prophet ﷺ '
                                           'described.',
                        'section': 'Praise, Mercy, and the Day of Recompense',
                        'difficulty': 'hard',
                    },
                    {
                        'text': 'A speaker claims 1:7 was revealed only to condemn '
                                    'the Jews and Christians, citing an unnamed report. '
                                    'What is the most careful response?',
                        'options': [
                                       'Treat the report as unverified until its '
                                           'source and chain are checked, and note that '
                                           '1:7 asks every worshipper to seek the blessed '
                                           'path and avoid both anger and straying',
                                       'Accept it fully because every report quoted '
                                           'from tafsir is authentic',
                                       'Reject 1:7 entirely because its wording is '
                                           'unclear',
                                       "Assume the verse refers only to the Prophet's "
                                           'ﷺ contemporaries and has no moral meaning',
                                   ],
                        'correct_index': 0,
                        'explanation': 'Tafsir reports linking the phrases to '
                                           'particular communities exist with varying '
                                           'chains and should be attributed and weighed, '
                                           "while the verse's warning applies to every "
                                           'worshipper; blanket acceptance or rejection '
                                           'is uncritical.',
                        'section': 'The Blessed Path and the Two Deviations',
                        'difficulty': 'hard',
                    },
                ],
    },

    'Surah al-Baqarah overview': {
        'one_line': 'Surah al-Baqarah functions as a comprehensive constitutional '
                        'framework that guides the Muslim community through spiritual, '
                        'legal, and historical dimensions of daily existence.',
        'objectives': [
                          'Identify the foundational historical context of the '
                              'Madinan revelation.',
                          'Explain the theological significance of the Throne Verse.',
                          'Analyze the lessons derived from the narratives regarding '
                              'the Children of Israel.',
                          'Apply the spiritual principles found in the closing '
                              'supplications to personal life.',
                      ],
        'hook': 'Imagine standing at the threshold of a new society, needing a '
                    'blueprint that balances divine law with the messy realities of human '
                    'governance. How can a single chapter provide both the intimate '
                    'details of personal prayer and the macro-level structure of an '
                    'entire state? Surah al-Baqarah offers this precise balance, serving '
                    'as the essential guide for believers transitioning from private '
                    'devotion to communal leadership.',
        'beats': [
                     [
                         'Revelation and Structure of the Longest Surah',
                         'Surah al-Baqarah, spanning 286 verses, serves as the '
                             'cornerstone of the Madinan period of revelation. Revealed '
                             'gradually over several years following the Hijrah, it '
                             "stands as the longest chapter in the Qur'an. Its name, "
                             'meaning The Cow, is derived from the narrative concerning '
                             'the Children of Israel and the sacrifice commanded by '
                             'Allah, a story that highlights the importance of obedience '
                             'and the dangers of procrastination or excessive '
                             'questioning. As a Madinan surah, it deals extensively with '
                             'the practicalities of communal life, establishing the legal '
                             'and ethical framework for the fledgling Muslim society in '
                             'Yathrib. Its length and depth reflect the transition from '
                             'the Meccan focus on foundational faith to the complex '
                             'requirements of an established, growing community tasked '
                             'with implementing divine guidance in every sphere of '
                             'existence.\n'
                             '\n'
                             'The surah functions as a constitution for the early Muslim '
                             'community, providing comprehensive guidance on how to '
                             'structure society, resolve conflicts, and maintain '
                             'spiritual integrity. It addresses the believers directly, '
                             'guiding them through the challenges of establishing a new '
                             'state while maintaining unwavering devotion to the unseen. '
                             'By covering a vast array of topics from personal piety to '
                             'public legislation, it ensures that the message of Islam is '
                             'not merely an abstract belief system but a living, '
                             'breathing reality. Scholars emphasize that its placement at '
                             "the beginning of the Qur'an, following the opening chapter "
                             'of al-Fatihah, signifies its role as the primary guide for '
                             'the practical application of the faith in a social and '
                             'political context.',
                     ],
                     [
                         'Core Theological and Legal Foundations',
                         'The theological core of the surah is anchored in the '
                             'concept of faith in the unseen, as established in its '
                             'opening verses. It clarifies the identity of the believers, '
                             'the disbelievers, and the hypocrites, providing a '
                             'psychological and spiritual map for navigating human '
                             'nature. A central highlight is the Throne Verse, Ayat '
                             'al-Kursi (2:255), which provides the most profound '
                             "description of Allah's attributes, affirming His absolute "
                             'sovereignty, knowledge, and self-sufficiency. This verse is '
                             'frequently recited by believers as a safeguard, reminding '
                             'them that the heavens and the earth are under His constant, '
                             'effortless protection. Following this, verse 2:256 '
                             'establishes the principle that there is no compulsion in '
                             'religion, emphasizing that the truth is distinct from '
                             'falsehood and that faith must be a matter of sincere '
                             'conviction rather than external force.\n'
                             '\n'
                             'Beyond theology, the surah provides the foundational laws '
                             'for the Islamic community. It details the requirements for '
                             'fasting during Ramadan, the rites of Hajj, and the '
                             'regulations surrounding marriage and divorce. It also '
                             'introduces critical economic ethics, most notably the '
                             'prohibition of riba, or interest, which is presented as a '
                             'fundamental barrier to a just society. By regulating debts '
                             'and legal contracts, the surah protects the rights of the '
                             'vulnerable and ensures that economic transactions reflect '
                             'the fairness and mercy inherent in the divine law. These '
                             'legal injunctions were essential for the socio-economic '
                             'stabilization of the community in Madinah during a period '
                             'of frequent external threats and internal societal shifts.',
                     ],
                     [
                         'Historical Narrative and Guidance for the Community',
                         'A significant portion of the surah recounts the history of '
                             'the Children of Israel, serving as a cautionary tale for '
                             'the new Muslim community. These narratives detail their '
                             'blessings, their struggles, and their eventual deviations '
                             'from the covenant of Allah. The purpose of these accounts '
                             'is not merely historical, but pedagogical; they encourage '
                             'the believers to remain steadfast and to avoid the pitfalls '
                             'of arrogance, disobedience, and the alteration of divine '
                             'commandments. The transition of the qibla from Jerusalem to '
                             "the Ka'bah in Makkah is a major historical milestone "
                             'discussed in this surah, marking the distinct identity of '
                             'the Muslim community and their connection to the legacy of '
                             'Prophet Ibrahim. This shift redirected the focus of the '
                             'believers toward the ancient house built for the worship of '
                             'the One God.\n'
                             '\n'
                             'The surah emphasizes the necessity of maintaining the '
                             'covenant through constant vigilance and adherence to the '
                             'revealed path. It addresses the complexities of warfare and '
                             'the ethics of struggle, providing guidelines for conduct '
                             'that distinguish the believers from those who fight for '
                             'worldly gain. By linking historical lessons to current '
                             'obligations, the surah prepares the believers for the '
                             'realities of power and social responsibility. It serves as '
                             'a reminder that the success of the community is contingent '
                             'upon their collective commitment to justice, their patience '
                             'in the face of trials, and their unwavering reliance on the '
                             'guidance provided by the revelation as they navigate the '
                             'complexities of human history.',
                     ],
                     [
                         'Closing Supplications and Contemporary Application',
                         'The concluding verses of Surah al-Baqarah (2:285-286) '
                             'represent one of the most significant passages in the '
                             "entire Qur'an. These verses confirm the belief of the "
                             'Prophet ﷺ and the believers in all that has been revealed '
                             'by Allah, affirming the common foundation of the prophetic '
                             "message. The final du'a, which asks Allah not to burden the "
                             'believers beyond their capacity and to forgive their '
                             'shortcomings, provides a profound sense of comfort and '
                             'hope. It acknowledges human frailty while emphasizing the '
                             'mercy of the Creator, teaching the believers to seek '
                             'strength and pardon from the only source of true support. '
                             'These verses are often recited to instill humility and to '
                             'remind the individual of their ultimate dependence on the '
                             'divine will, especially when faced with the heavy '
                             'responsibilities of life.\n'
                             '\n'
                             'In a contemporary context, the surah serves as a vital '
                             'reminder that the law and the spirit are inseparable. '
                             'Misconceptions often arise when individuals attempt to '
                             'isolate legal rulings from the overarching goal of '
                             'purifying the heart and recognizing the majesty of Allah. '
                             'The surah challenges the reader to integrate the spiritual, '
                             'legal, and historical aspects of the faith into a cohesive '
                             'way of life. It teaches that true submission requires both '
                             'the performance of religious rituals and the establishment '
                             'of justice within the community. By studying this surah, '
                             'one learns that the path to success involves a balanced '
                             'approach to the world, where personal piety and communal '
                             'duty reinforce one another to create a society grounded in '
                             'the eternal principles of the Creator.',
                     ],
                 ],
        'text': [
                    'ٱللَّهُ لَآ إِلَٰهَ إِلَّا هُوَ ٱلۡحَيُّ ٱلۡقَيُّومُۚ لَا '
                        'تَأۡخُذُهُۥ سِنَةٞ وَلَا نَوۡمٞۚ لَّهُۥ مَا فِي ٱلسَّمَٰوَٰتِ '
                        'وَمَا فِي ٱلۡأَرۡضِۗ مَن ذَا ٱلَّذِي يَشۡفَعُ عِندَهُۥٓ إِلَّا '
                        'بِإِذۡنِهِۦۚ يَعۡلَمُ مَا بَيۡنَ أَيۡدِيهِمۡ وَمَا خَلۡفَهُمۡۖ '
                        'وَلَا يُحِيطُونَ بِشَيۡءٖ مِّنۡ عِلۡمِهِۦٓ إِلَّا بِمَا شَآءَۚ '
                        'وَسِعَ كُرۡسِيُّهُ ٱلسَّمَٰوَٰتِ وَٱلۡأَرۡضَۖ وَلَا يَـُٔودُهُۥ '
                        'حِفۡظُهُمَاۚ وَهُوَ ٱلۡعَلِيُّ ٱلۡعَظِيمُ',
                    'Allah - there is no deity except Him, the Ever-Living, the '
                        'Sustainer of [all] existence. Neither drowsiness overtakes Him '
                        'nor sleep. To Him belongs whatever is in the heavens and '
                        'whatever is on the earth. Who is it that can intercede with Him '
                        'except by His permission? He knows what is [presently] before '
                        'them and what will be after them, and they encompass not a thing '
                        'of His knowledge except for what He wills. His Kursi extends '
                        'over the heavens and the earth, and their preservation tires Him '
                        'not. And He is the Most High, the Most Great',
                    '2:255',
                    "Notice how the verse establishes Allah's absolute independence "
                        'and sovereignty over all creation, providing the theological '
                        'bedrock for every law introduced elsewhere in the surah.',
                ],
        'hadith': [
                      'Whoever recites the last two verses of Surah al-Baqarah at '
                          'night, they will be sufficient for him.',
                      'Sahih al-Bukhari, Book of Merits of the Quran',
                      'H — sahih',
                  ],
        'turn': 'This lesson requires you to move beyond viewing the surah as a '
                    'collection of disjointed rules. Instead, consider the text as a '
                    'cohesive constitution. You must evaluate how the prohibition of riba '
                    'or the rules of marriage contribute to the larger goal of social '
                    'justice. Reflect on how your daily actions align with the divine '
                    'framework established here, shifting your focus from individual '
                    'ritual to the collective welfare of the Muslim community.',
        'slip': 'Some suggest the narrative of the cow is merely a historical '
                    'anecdote about a ritual slaughter. However, this interpretation '
                    'ignores the deeper lesson regarding the dangers of excessive '
                    'questioning and procrastination when obeying divine commands. The '
                    'story serves as a warning against delaying obedience, emphasizing '
                    'that faith requires immediate and sincere compliance with the '
                    'guidance provided by Allah.',
        'practice': 'Select one specific debt-related or economic transaction this '
                        'week and ensure it is handled with complete transparency and an '
                        'avoidance of interest, reflecting the ethical mandate of the '
                        'surah.',
        'recap': [
                     'Surah al-Baqarah serves as the foundational constitution for '
                         'the Madinan Muslim community.',
                     'The Throne Verse affirms the absolute sovereignty and knowledge '
                         'of Allah over everything.',
                     'Historical accounts of the Children of Israel warn believers '
                         'against arrogance and disobedience.',
                     'The prohibition of riba establishes essential ethical '
                         'boundaries for all economic activities.',
                     'Concluding supplications offer believers a path to seek divine '
                         'mercy and forgiveness daily.',
                 ],
        'check': [
                     [
                         'Why is the cow narrative important?',
                         'It teaches the necessity of prompt obedience and cautions '
                             'against excessive questioning and hesitation.',
                     ],
                     [
                         'What is the significance of the qibla change?',
                         'It established a unique identity for the Muslims, linking '
                             "them to Prophet Ibrahim's legacy.",
                     ],
                     [
                         'How do the final verses help?',
                         'They provide spiritual comfort by acknowledging human '
                             "frailty and seeking Allah's mercy and support.",
                     ],
                 ],
        'key_terms': [
                         [
                             'Madinan',
                             "Surahs revealed after the Prophet's Hijrah to Yathrib "
                                 'focusing on community legislation.',
                         ],
                         [
                             'Ayat al-Kursi',
                             'The 255th verse of al-Baqarah, describing the majesty '
                                 'and attributes of Allah.',
                         ],
                         [
                             'Riba',
                             'Prohibited interest or usury that creates economic '
                                 'injustice and exploitation in society.',
                         ],
                         [
                             'Qibla',
                             "The direction toward the Ka'bah in Makkah that Muslims "
                                 'face during their prayers.',
                         ],
                         [
                             'Unseen',
                             'The realm of existence beyond human perception which '
                                 'believers accept through divine revelation.',
                         ],
                     ],
        'sources': [
                       {
                           'citation': "Qur'an 2:255",
                           'kind': 'quran',
                           'grade': 'quran',
                           'url': '',
                           'note': "Defines the core theological nature of Allah's "
                                       'sovereignty.',
                       },
                       {
                           'citation': 'Sahih al-Bukhari, Book 61',
                           'kind': 'hadith',
                           'grade': 'sahih',
                           'url': '',
                           'note': 'Validates the spiritual protection of reciting '
                                       'the closing verses.',
                       },
                       {
                           'citation': "Ibn Kathir, Tafsir al-Qur'an",
                           'kind': 'book',
                           'grade': 'scholarly',
                           'url': '',
                           'note': 'Explains the historical context of the Madinan '
                                       'revelations.',
                       },
                   ],
        'quiz': [
                    {
                        'text': 'What does the cow narrative primarily warn against?',
                        'options': [
                                       'Neglecting ritual fasting',
                                       'Excessive questioning and delay',
                                       'Ignoring the qibla change',
                                       'Disrespecting the Prophet',
                                   ],
                        'correct_index': 1,
                        'explanation': 'The story emphasizes that hesitation and '
                                           'unnecessary questioning are barriers to true '
                                           'obedience and spiritual growth.',
                        'section': 'Revelation and Structure of the Longest Surah',
                        'difficulty': 'medium',
                    },
                    {
                        'text': "Which verse is noted for describing Allah's "
                                    'attributes?',
                        'options': [
                                       '2:285',
                                       '2:256',
                                       '2:255',
                                       '2:1',
                                   ],
                        'correct_index': 2,
                        'explanation': 'Ayat al-Kursi (2:255) is the preeminent verse '
                                           "for understanding Allah's sovereignty, "
                                           'knowledge, and self-sufficiency.',
                        'section': 'Core Theological and Legal Foundations',
                        'difficulty': 'easy',
                    },
                    {
                        'text': 'What does the shift in qibla symbolize?',
                        'options': [
                                       'A rejection of all past prophets',
                                       'The establishment of a distinct identity',
                                       'A preference for Makkah over Jerusalem',
                                       'The end of the Hajj pilgrimage',
                                   ],
                        'correct_index': 1,
                        'explanation': 'The change marked a distinct community '
                                           'identity while connecting the believers to '
                                           'the legacy of Prophet Ibrahim.',
                        'section': 'Historical Narrative and Guidance for the Community',
                        'difficulty': 'medium',
                    },
                    {
                        'text': 'What is the economic goal of prohibiting riba?',
                        'options': [
                                       'To increase state revenue',
                                       'To prevent exploitation of the vulnerable',
                                       'To encourage private hoarding',
                                       'To limit international trade',
                                   ],
                        'correct_index': 1,
                        'explanation': 'Prohibiting interest is intended to foster a '
                                           'just society by protecting vulnerable members '
                                           'from economic exploitation.',
                        'section': 'Core Theological and Legal Foundations',
                        'difficulty': 'medium',
                    },
                    {
                        'text': 'What do the final verses (2:285-286) offer?',
                        'options': [
                                       'A list of punishments for sins',
                                       'A template for legal contracts',
                                       'Comfort and a plea for divine mercy',
                                       'A history of the early battles',
                                   ],
                        'correct_index': 2,
                        'explanation': 'These verses provide solace by acknowledging '
                                           'human weakness and asking Allah for ease and '
                                           'forgiveness.',
                        'section': 'Closing Supplications and Contemporary Application',
                        'difficulty': 'easy',
                    },
                    {
                        'text': 'Which source confirms the merit of reciting 2:285-286?',
                        'options': [
                                       'Sahih al-Bukhari',
                                       'The Torah',
                                       'A personal opinion',
                                       'A scholarly commentary',
                                   ],
                        'correct_index': 0,
                        'explanation': "Sahih al-Bukhari records the Prophet's "
                                           'statement regarding the sufficiency of these '
                                           'verses for the believer.',
                        'section': 'Closing Supplications and Contemporary Application',
                        'difficulty': 'hard',
                    },
                ],
    },

    'Ali Imran': {
        'one_line': 'Surah Al‑Imrān calls believers to unite under Allah’s singular '
                        'truth, balancing clear law with reflective insight for a '
                        'cohesive ummah.',
        'objectives': [
                          'Distinguish between manifest and allegorical verses and '
                              'apply the distinction to contemporary issues.',
                          'Explain how the testimony of the People of Knowledge '
                              'reinforces tawḥīd.',
                          'Describe the Prophet’s ﷺ gentle leadership as a model for '
                              'modern community guidance.',
                          'Apply the signs of creation (3:190‑191) to personal and '
                              'ecological responsibility.',
                      ],
        'hook': 'Imagine standing on the battlefield of Uhud, dust swirling, hearts '
                    'trembling, while the Qur’an reminds you that victory belongs solely '
                    'to Allah. How would that awareness shape your response to today’s '
                    'divisions within the Muslim community?',
        'beats': [
                     [
                         'Context and Core Themes',
                         'Surah\u202fAl‑Imrân opens with a direct address to the '
                             'believers, linking the Battle of Uhud and the earlier '
                             'encounters with the People of the Book. The opening verses '
                             '(3:1‑7) establish the Qur’an’s dual nature: some passages '
                             'are clear and decisive, while others are allegorical, '
                             'requiring reflection. This structural cue prepares the '
                             'reader for a discourse that balances legal injunctions, '
                             'theological affirmations, and moral exhortations. By '
                             'recalling the trials at Uhud, the text reminds the '
                             'community of perseverance and the necessity of unity under '
                             'Allah’s singular sovereignty.\n'
                             '\n'
                             'The unity of Allah (tawḥīd) is reinforced throughout the '
                             'chapter, especially in verses that contrast divine oneness '
                             'with the polytheistic practices of the Quraysh. Verse\u202f3:18 '
                             'presents the testimony of the People of Knowledge, who '
                             'declare that Allah is free from any offspring, emphasizing '
                             'that He neither begets nor is begotten. This declaration '
                             'underlines the Qur’an’s rejection of associating partners '
                             'with God and sets a theological foundation for later '
                             'discussions about the family of Maryam and Isa, whose '
                             'miraculous births occur without paternal involvement, '
                             'further illustrating divine power.\n'
                             '\n'
                             'The narrative then shifts to the story of Maryam and Isa '
                             '(3:45‑55), highlighting their elevated status and the '
                             'miracles granted to them. Their accounts serve as signs for '
                             'believers and as a bridge between the Islamic message and '
                             'earlier revelations. By presenting Isa as a messenger who '
                             'confirms the Torah, the Qur’an positions itself within a '
                             'continuum of monotheistic prophets, reinforcing the concept '
                             'of a single, unbroken ummah bound by faith rather than '
                             'ethnicity or tribe.',
                     ],
                     [
                         'Qur’anic Evidence and Prophetic Guidance',
                         'Verse\u202f3:103 commands believers to hold fast to the rope of '
                             'Allah, symbolizing the collective unity of the Muslim '
                             'community. This metaphor stresses that cohesion is achieved '
                             'through shared belief and practice, not through tribal or '
                             'political affiliations. The Prophet ﷺ exemplifies this '
                             'principle through his gentle leadership style, as '
                             'articulated in verse\u202f3:159, where he is described as a '
                             'mercy to the believers, balancing firmness with compassion '
                             'to maintain communal harmony.\n'
                             '\n'
                             'The chapter also addresses the intellectual '
                             'responsibilities of its audience. Verses\u202f3:190‑191 invite '
                             'those endowed with understanding to contemplate the '
                             'heavens, the earth, and the alternating night and day as '
                             'signs pointing to Allah’s existence and omnipotence. These '
                             'verses serve as an invitation to use reason alongside '
                             'revelation, encouraging a reflective approach to faith that '
                             'transcends blind imitation. The Qur’an thus positions '
                             'rational inquiry as a complementary path to spiritual '
                             'truth, reinforcing the earlier distinction between clear '
                             'and allegorical verses.\n'
                             '\n'
                             'Hadith literature supports the Qur’anic emphasis on gentle '
                             'guidance. The Prophet ﷺ is reported to have advised that '
                             'the best of deeds are those performed with kindness, and '
                             'that harshness alienates hearts. This prophetic counsel '
                             'aligns with the Qur’anic portrayal of mercy, illustrating a '
                             'consistent ethic that binds the community together through '
                             'empathy, patience, and mutual respect, thereby fulfilling '
                             'the divine call for unity and understanding.',
                     ],
                     [
                         'Structural Themes Explained',
                         'Surah\u202fAl‑ʿImrān opens by recalling the Battle of Uhud, '
                             'reminding believers that victory belongs to Allah alone. '
                             'Verse\u202f3:7 draws a clear line between the manifest '
                             'verses—those that are explicit, decisive, and form the '
                             'foundation of law—and the allegorical verses, which conceal '
                             'deeper meanings for those endowed with insight. The Qur’an '
                             'states that only those who possess ‘taqwā’ and a sound '
                             'heart can grasp the hidden layers, establishing a hierarchy '
                             'of understanding that guides scholars in exegesis.\n'
                             '\n'
                             'Verse\u202f3:18 affirms that the Prophet ﷺ and the believers '
                             'testify that there is no deity but Allah, and that He is '
                             'One. This declaration is reinforced by the ‘People of '
                             'Knowledge’ who, by virtue of their piety and insight, '
                             'confirm the unity of the Divine and the authenticity of the '
                             'revelation. Their testimony creates an epistemic bridge: '
                             'the lay community receives certainty through the authority '
                             'of those who have mastered the Qur’an, ensuring that the '
                             'core creed remains unaltered across generations.\n'
                             '\n'
                             'The narrative then shifts to Maryam and Isa (3:45‑55), '
                             'presenting a miraculous birth that validates Allah’s power '
                             'and underscores the continuity of prophetic messages. '
                             'Verse\u202f3:103 calls the Muslim community to unite as a single '
                             '‘ummah’, echoing the earlier call for unity under the One '
                             'God. The Prophet’s ﷺ gentleness in verse\u202f3:159 is presented '
                             'as the ideal conduct for leaders, balancing firmness with '
                             'compassion. Finally, verses\u202f3:190‑191 invite reflection on '
                             'the heavens, the earth, and the alternation of night and '
                             'day as signs for those whose hearts are open to '
                             'contemplation.',
                     ],
                     [
                         'Practical Implications',
                         'Understanding the split between manifest and allegorical '
                             'verses equips contemporary Muslims to differentiate legal '
                             'rulings from spiritual reflections. When a verse is '
                             'explicit—such as the prohibition of injustice—it becomes a '
                             'direct command, while metaphorical passages invite '
                             'contemplation and contextual analysis. This framework '
                             'discourages literalist extremism and encourages believers '
                             'to seek qualified scholarship before forming conclusions, '
                             'thereby preserving the integrity of the faith and '
                             'preventing the fragmentation that arose from unsound '
                             'interpretations in early Islamic history.\n'
                             '\n'
                             'The testimony of the People of Knowledge (3:18) translates '
                             'into a modern obligation to respect qualified exegetes and '
                             'to maintain communal cohesion (3:103). Decisions on public '
                             'policy, education, or inter‑faith dialogue should be guided '
                             'by leaders who embody the Prophet’s ﷺ gentleness (3:159), '
                             'balancing firmness with compassion. When scholars '
                             'collectively affirm core tenets, the ummah experiences a '
                             'reinforced sense of identity, reducing sectarian drift and '
                             'ensuring that reforms are rooted in authentic tradition '
                             'rather than personal whims.\n'
                             '\n'
                             'Verses\u202f3:190‑191 call believers to ponder the natural '
                             'cycles as signs of divine wisdom, a directive that acquires '
                             'urgency amid contemporary ecological crises. Recognizing '
                             'the alternation of night and day, the rise and fall of '
                             'tides, and the diversity of creation motivates Muslims to '
                             'adopt sustainable practices and to advocate for '
                             'environmental stewardship as an act of worship. Such '
                             'reflection also nurtures humility, reminding the community '
                             'that true understanding belongs to Allah alone, thereby '
                             'curbing arrogance and fostering a collective responsibility '
                             'to protect the world entrusted to humanity.',
                     ],
                 ],
        'text': [
                    'إِنَّ فِي خَلۡقِ ٱلسَّمَٰوَٰتِ وَٱلۡأَرۡضِ وَٱخۡتِلَٰفِ ٱلَّيۡلِ '
                        'وَٱلنَّهَارِ لَأٓيَٰتٖ لِّأُوْلِي ٱلۡأَلۡبَٰبِ',
                    'Indeed, in the creation of the heavens and the earth and the '
                        'alternation of the night and the day are signs for those of '
                        'understanding',
                    '3:190',
                    'Notice how the verse links natural phenomena directly to the '
                        'intellect of the believer.',
                ],
        'hadith': [
                      'The Prophet ﷺ said: ‘Kindness is a sign of faith, and '
                          'harshness is a sign of hypocrisy.’',
                      'Sahih Muslim, Book of Good Manners',
                      'H — sahih',
                  ],
        'turn': 'This lesson asks you to examine the Qur’an’s dual approach: where '
                    'the text is explicit, obey it without hesitation; where it is '
                    'allegorical, seek knowledgeable insight before forming a judgment. '
                    'Reflect on the unity urged in 3:103 and model your interactions with '
                    'the same mercy described in 3:159, especially when faced with '
                    'disagreement. Finally, let the natural world prompt you to act '
                    'responsibly for the environment, turning contemplation into tangible '
                    'stewardship.',
        'slip': 'Many think 3:190 only encourages scientific study, ignoring its '
                    'spiritual purpose. The verse pairs observation with ‘those who '
                    'possess understanding,’ meaning the signs point to Allah’s '
                    'existence, not merely to empirical knowledge. Scholars such as Ibn '
                    'Kathir explain that contemplation leads to tawḥīd, not to secular '
                    'curiosity alone, correcting the misconception that the Qur’an '
                    'separates faith from reason.',
        'practice': 'Spend 15 minutes this week observing sunrise or sunset, then '
                        'write a short reflection on how the alternation of light and '
                        'darkness reminds you of Allah’s power and your duty to protect '
                        'creation.',
        'recap': [
                     'Uhud’s reminder frames the need for divine reliance.',
                     'Clear verses give law; allegorical verses invite insight.',
                     'People of Knowledge affirm Allah’s oneness.',
                     'Prophet’s ﷺ gentleness guides communal leadership.',
                     'Creation’s signs call for thoughtful stewardship.',
                 ],
        'check': [
                     [
                         'What two categories does verse 3:7 distinguish?',
                         'It separates manifest verses, which are clear and decisive, '
                             'from allegorical verses, which conceal deeper meanings for '
                             'those with insight.',
                     ],
                     [
                         'How does the Prophet’s ﷺ behavior in 3:159 exemplify '
                             'leadership?',
                         'He is described as a mercy, balancing firmness with '
                             'compassion, which models gentle guidance for the community.',
                     ],
                     [
                         'Why are the signs of the heavens and earth relevant to '
                             'believers today?',
                         'They remind believers of Allah’s existence and inspire '
                             'responsible care for the environment as an act of worship.',
                     ],
                 ],
        'key_terms': [
                         [
                             'Tawḥīd',
                             'The absolute oneness of Allah, rejecting any partners '
                                 'or offspring.',
                         ],
                         [
                             'Taqqā',
                             'God-consciousness that protects a person from wrongdoing.',
                         ],
                         [
                             'People of Knowledge',
                             'Those who, through piety and learning, are qualified to '
                                 'interpret deeper Qur’anic meanings.',
                         ],
                         [
                             'Ummah',
                             'The collective body of Muslims united by faith rather '
                                 'than ethnicity or tribe.',
                         ],
                         [
                             'Al‑Mudhakkir',
                             'The concept of reflective verses that require '
                                 'contemplation to uncover layered meanings.',
                         ],
                     ],
        'sources': [
                       {
                           'citation': "Qur'an 3:190‑191",
                           'kind': 'quran',
                           'grade': 'quran',
                           'url': '',
                           'note': 'Supports reflection on natural signs',
                       },
                       {
                           'citation': 'Sahih Muslim, Book of Good Manners',
                           'kind': 'hadith',
                           'grade': 'sahih',
                           'url': '',
                           'note': 'Prophetic guidance on kindness',
                       },
                       {
                           'citation': "Ibn Kathir, Tafsir al-Qur'an al-Azim",
                           'kind': 'book',
                           'grade': 'scholarly',
                           'url': '',
                           'note': 'Explains the purpose of allegorical verses',
                       },
                   ],
        'quiz': [
                    {
                        'text': 'Which verse explicitly calls believers to hold fast '
                                    'to the rope of Allah?',
                        'options': [
                                       '3:103',
                                       '3:159',
                                       '3:190',
                                       '3:7',
                                   ],
                        'correct_index': 0,
                        'explanation': '3:103 commands unity; the other verses '
                                           'address mercy, signs, and verse categories.',
                        'section': 'Context and Core Themes',
                        'difficulty': 'easy',
                    },
                    {
                        'text': 'What does verse 3:7 say about those who can '
                                    'understand allegorical verses?',
                        'options': [
                                       'Only the ignorant can understand them',
                                       'Only those with taqwā and a sound heart',
                                       'Everyone can understand them',
                                       'Only the Prophet can understand them',
                                   ],
                        'correct_index': 1,
                        'explanation': 'The verse links deeper understanding to taqwā '
                                           'and a pure heart; the other options misstate '
                                           'the condition.',
                        'section': 'Structural Themes Explained',
                        'difficulty': 'easy',
                    },
                    {
                        'text': 'Why does the Qur’an contrast clear and allegorical '
                                    'verses?',
                        'options': [
                                       'To confuse believers',
                                       'To separate law from moral reflection',
                                       'To limit knowledge to scholars',
                                       'To hide the truth',
                                   ],
                        'correct_index': 1,
                        'explanation': 'The contrast guides believers to know when a '
                                           'verse is legal rulings versus reflective '
                                           'teaching; other choices misinterpret the '
                                           'purpose.',
                        'section': 'Qur’anic Evidence and Prophetic Guidance',
                        'difficulty': 'medium',
                    },
                    {
                        'text': 'How does the Prophet’s ﷺ gentleness in 3:159 relate '
                                    'to modern leadership?',
                        'options': [
                                       'It suggests leaders should avoid firmness',
                                       'It encourages balancing firmness with '
                                           'compassion',
                                       'It mandates only spiritual guidance',
                                       'It rejects any form of authority',
                                   ],
                        'correct_index': 1,
                        'explanation': 'The verse models a leader who is merciful yet '
                                           'decisive; other options either overstate or '
                                           'misrepresent the balance.',
                        'section': 'Qur’anic Evidence and Prophetic Guidance',
                        'difficulty': 'medium',
                    },
                    {
                        'text': 'Which of the following best reflects the practical '
                                    'use of 3:190‑191 today?',
                        'options': [
                                       'Ignore environmental issues',
                                       'Use signs to argue against science',
                                       'Reflect on creation and adopt sustainable '
                                           'habits',
                                       'Treat nature as irrelevant to faith',
                                   ],
                        'correct_index': 2,
                        'explanation': 'The verses invite contemplation leading to '
                                           'stewardship; the other options contradict the '
                                           'intended ethical outcome.',
                        'section': 'Practical Implications',
                        'difficulty': 'hard',
                    },
                    {
                        'text': 'When evaluating a verse’s classification, which '
                                    'source should be consulted first?',
                        'options': [
                                       'Personal opinion',
                                       'Qualified exegetes',
                                       'Popular media',
                                       'Historical fiction',
                                   ],
                        'correct_index': 1,
                        'explanation': 'Qualified exegetes provide the scholarly '
                                           'insight required; the other options lack '
                                           'authority and methodological soundness.',
                        'section': 'Structural Themes Explained',
                        'difficulty': 'hard',
                    },
                ],
    },

    'An-Nisa': {
        'one_line': 'Surah An-Nisa establishes enduring legal frameworks for family '
                        'law, inheritance, and social justice to safeguard the vulnerable '
                        'in the nascent Islamic state.',
        'objectives': [
                          'Analyze the historical context of Surah An-Nisa following '
                              'the Battle of Uhud.',
                          'Examine divine regulations concerning inheritance, '
                              'marriage, and human dignity.',
                          'Evaluate the principles of governance, obedience, and '
                              'absolute justice.',
                          "Address contemporary misconceptions regarding women's "
                              'rights and legal rulings in the Surah.',
                      ],
        'hook': 'When war leaves a community fractured with grieving widows and '
                    'defenseless orphans, who ensures their survival? Pre-Islamic custom '
                    'left the vulnerable at the mercy of tribal strongmen, stripping them '
                    'of property and dignity. Then revelation descended in Madinah to '
                    'restructure the very foundations of human society.',
        'beats': [
                     [
                         'Historical Context and Overview of Surah An-Nisa',
                         'Surah An-Nisa, meaning The Women, is the fourth chapter of '
                             "the Qur'an and was revealed almost entirely in Madinah "
                             'following the migration. As the second longest Surah in the '
                             'text, it addresses the immense social restructuring '
                             'required to build a stable Islamic commonwealth after the '
                             'trauma of the Battle of Uhud and various tribal conflicts. '
                             'The community in Madinah faced severe internal pressures, '
                             'including a growing population of widows, orphans, and '
                             'vulnerable dependents whose rights were routinely neglected '
                             'under pre-Islamic customary law. The Surah establishes '
                             'robust legal protections for these groups while '
                             'simultaneously regulating the expanding Muslim society.\n'
                             '\n'
                             'The structural unity of An-Nisa centers on the concept of '
                             'taqwa, or God-consciousness, which appears in its very '
                             'opening verse as the foundation for social justice. It '
                             'weaves together legislation on family law, inheritance '
                             'shares, marriage restrictions, the treatment of the People '
                             'of the Book, and the rules of engagement during warfare and '
                             'migration. By anchoring civic duties in spiritual '
                             'accountability, the Surah transforms tribal loyalties into '
                             'an overarching brotherhood of faith. Every legal injunction '
                             'regarding property or persons is framed as a direct '
                             'covenant with Allah, demanding meticulous adherence even '
                             'when personal desires or ancient traditions pull in the '
                             'opposite direction.',
                     ],
                     [
                         'Foundational Verses on Human Dignity and Family Law',
                         'The opening verse, 4:1, commands humanity to revere the '
                             'Lord who created them from a single soul and spread from it '
                             'countless men and women, reminding believers of their '
                             'shared origin and mutual obligations. This foundational '
                             'verse pairs the demand for divine consciousness with the '
                             'duty to honor kinship ties, establishing the sanctity of '
                             'human dignity as the benchmark of an Islamic society. '
                             "Moving directly into the protection of society's most "
                             'vulnerable, verse 4:3 regulates marriage and polygyny in '
                             'the wake of Uhud, where many men fell and left behind '
                             'dependent families. It famously restricts multiple wives to '
                             'a maximum of four, conditional upon absolute fairness and '
                             'fear of injustice, noting that if equitable treatment is '
                             'impossible, a man must marry only one.\n'
                             '\n'
                             'The intricate mechanics of inheritance are detailed in '
                             'verses 4:11 and 4:12, which permanently dismantle '
                             'pre-Islamic practices that barred women and children from '
                             'inheriting wealth. These verses assign fixed, mandatory '
                             'shares to daughters, mothers, wives, and sisters, ensuring '
                             'that property circulates through the wider family rather '
                             'than accumulating exclusively among fighting men. '
                             'Furthermore, verse 4:34 addresses marital governance and '
                             'financial maintenance. While traditional interpretations '
                             'historically granted husbands broad disciplinary authority, '
                             'contemporary and classical scholarship vigorously debate '
                             'the precise meaning of key terms such as qawwamun and '
                             'daraba. Significantly, historical reports confirm that the '
                             'Prophet Muhammad never struck any of his wives, modeling an '
                             'ethic of gentle forbearance and relational respect that '
                             'overrides harsh literalisms.',
                     ],
                     [
                         'Governance, Justice, and the Believing Community',
                         'As the Madinan state matured, An-Nisa provided vital '
                             'administrative and judicial coordinates to maintain '
                             'internal cohesion against hypocrites and external threats. '
                             'Verse 4:59 forms a cornerstone of Islamic political ethics '
                             'by commanding obedience to Allah, to the Messenger, and to '
                             'those charged with authority among the believers. '
                             'Crucially, the verse instructs that any disputes must be '
                             'referred back to Allah and the Messenger, subordinating '
                             'human rulers to divine law. This establishes a clear '
                             'constitutional check on power, ensuring that political '
                             'leaders cannot demand obedience in acts of disobedience to '
                             'the Creator.\n'
                             '\n'
                             'The broader defense of human rights is powerfully '
                             'reinforced in verse 4:75, which issues a stirring call to '
                             'action for the oppressed men, women, and children who cry '
                             'out in Makkah for deliverance, asking their Lord to rescue '
                             'them from an oppressive society. This verse mobilizes the '
                             'believing community to engage in active rescue operations '
                             'and migration, linking faith directly to social '
                             'intervention. Later in the text, verse 4:135 elevates the '
                             'pursuit of justice to a sacred spiritual obligation, '
                             'commanding believers to stand firmly for justice as '
                             'witnesses for Allah, even if it goes against themselves, '
                             'their parents, or their closest kin. Wealth or poverty must '
                             'never sway a believer from rendering fair testimony, '
                             'because Allah is closer to both parties than any partisan '
                             'loyalties.',
                     ],
                     [
                         'Application, Misconceptions, and Contemporary Relevance',
                         'A persistent modern misconception regarding Surah An-Nisa '
                             'is that its legal rulings are merely archaic customs '
                             'irrelevant to contemporary pluralistic societies. In '
                             'reality, the legal frameworks outlined in the Surah were '
                             'radically progressive for their time, granting women '
                             'independent financial ownership, contractual agency in '
                             'marriage, and non-negotiable inheritance rights centuries '
                             'before Western legal systems offered similar protections. '
                             'Applying An-Nisa today requires Muslims to look past '
                             'cultural patriarchal baggage and return to the primary '
                             'legislative intent of the text, which consistently '
                             'champions the vulnerable, checks abuses of power, and '
                             'demands rigorous accountability from those who hold '
                             'financial or social leverage.\n'
                             '\n'
                             'Another vital area of application involves relations with '
                             'the People of the Book and minority communities within a '
                             'shared civic space. The Surah outlines fair dealings, '
                             'ethical treaties, and the boundaries of trust during times '
                             'of political friction and warfare. By studying An-Nisa, '
                             'believers learn to navigate migration, legal disputes, and '
                             'domestic life with moral integrity and steadfast patience. '
                             'The Surah concludes by reminding humanity that divine mercy '
                             'encompasses all who repent and reform, offering an open '
                             'door of redemption. Ultimately, An-Nisa trains the '
                             'believing community to build resilient families and just '
                             'societies anchored firmly in the pursuit of truth, equity, '
                             'and unwavering devotion to Allah.',
                     ],
                 ],
        'text': [
                    'يَـٰٓأَيُّهَا ٱلنَّاسُ ٱتَّقُواْ رَبَّكُمُ ٱلَّذِي خَلَقَكُم '
                        'مِّن نَّفۡسٖ وَٰحِدَةٖ وَخَلَقَ مِنۡهَا زَوۡجَهَا وَبَثَّ '
                        'مِنۡهُمَا رِجَالٗا كَثِيرٗا وَنِسَآءٗۚ وَٱتَّقُواْ ٱللَّهَ '
                        'ٱلَّذِي تَسَآءَلُونَ بِهِۦ وَٱلۡأَرۡحَامَۚ إِنَّ ٱللَّهَ كَانَ '
                        'عَلَيۡكُمۡ رَقِيبٗا',
                    'O mankind, fear your Lord, who created you from one soul and '
                        'created from it its mate and dispersed from both of them many '
                        'men and women. And fear Allah, through whom you ask one another, '
                        'and the wombs. Indeed Allah is ever, over you, an Observer',
                    '4:1',
                    'Notice how the opening verse links the universal origin of '
                        'humanity directly to the imperative of divine consciousness and '
                        'social responsibility.',
                ],
        'hadith': [
                      'Aisha reported that the Messenger of Allah never struck '
                          'anything with his hand, neither a woman nor a servant, except '
                          'when fighting in the path of Allah.',
                      'Sahih Muslim, Book of Virtues, Hadith 2328',
                      'H — sahih',
                  ],
        'turn': 'This lesson asks you to examine how divine law balances individual '
                    'rights with collective welfare. You will study how Surah An-Nisa '
                    'dismantles unjust tribal customs and replaces them with strict legal '
                    'safeguards for women, orphans, and dependents. You must look past '
                    'surface-level readings to grasp the primary legislative intent of '
                    'equity and taqwa.',
        'slip': "A common error assumes that Madinan legislation diminishes women's "
                    'autonomy. In historical reality, the inheritance and property rights '
                    'granted in An-Nisa were revolutionary, predating modern Western '
                    'legal reforms by centuries. Archival evidence shows women owned '
                    'property independently and managed their own financial portfolios.',
        'practice': "Review your family's estate planning to ensure that all rightful "
                        'heirs, particularly female dependents, are accounted for in '
                        'accordance with Islamic jurisprudence.',
        'recap': [
                     'Surah An-Nisa was revealed in Madinah to address major social '
                         'restructuring.',
                     'Verse 4:1 anchors all social justice in shared human origin and '
                         'God-consciousness.',
                     'Mandatory inheritance shares permanently protect women and '
                         'children from exploitation.',
                     'Justice is commanded as an absolute spiritual duty, superseding '
                         'personal loyalties.',
                     'The Surah provides timeless legal frameworks for vulnerable '
                         'dependents and state governance.',
                 ],
        'check': [
                     [
                         'What core concept opens Surah An-Nisa to establish social '
                             'justice?',
                         'The concept of taqwa, or God-consciousness, is introduced '
                             'in verse 4:1 as the foundation for honoring human dignity '
                             'and kinship.',
                     ],
                     [
                         'How did the inheritance laws in verses 4:11 and 4:12 alter '
                             'pre-Islamic norms?',
                         'They permanently dismantled customs that barred women and '
                             'children from inheriting wealth by assigning them fixed, '
                             'mandatory shares.',
                     ],
                     [
                         'What does verse 4:135 demand regarding testimony and justice?',
                         'It commands believers to stand firmly for justice as '
                             'witnesses for Allah, even if it opposes themselves, '
                             'parents, or close kin.',
                     ],
                 ],
        'key_terms': [
                         [
                             'An-Nisa',
                             "The fourth chapter of the Qur'an, titled The Women, "
                                 'focusing on family law and social justice.',
                         ],
                         [
                             'Taqwa',
                             'God-consciousness or awareness of Allah, serving as the '
                                 'primary anchor for civic and moral duties.',
                         ],
                         [
                             'Qawwamun',
                             'A term describing those who maintain and protect '
                                 'dependents, discussed in the context of marital '
                                 'governance.',
                         ],
                         [
                             'Inheritance Shares',
                             'Mandatory fixed portions of a deceased estate '
                                 'designated for specific family members in Islamic law.',
                         ],
                         [
                             'People of the Book',
                             "A Qur'anic term referring to Jews and Christians, with "
                                 'whom Muslims share historical and legal relations.',
                         ],
                     ],
        'sources': [
                       {
                           'citation': "Qur'an 4:1",
                           'kind': 'quran',
                           'grade': 'quran',
                           'url': '',
                           'note': 'Establishes human dignity and shared origin.',
                       },
                       {
                           'citation': 'Sahih Muslim, Book 30, Hadith 5749',
                           'kind': 'hadith',
                           'grade': 'sahih',
                           'url': '',
                           'note': 'Demonstrates prophetic practice regarding gentle '
                                       'conduct.',
                       },
                       {
                           'citation': 'Tafsir Ibn Kathir, commentary on Surah An-Nisa',
                           'kind': 'book',
                           'grade': 'scholarly',
                           'url': '',
                           'note': 'Explains classical rulings on inheritance.',
                       },
                   ],
        'quiz': [
                    {
                        'text': 'What historical event heavily influenced the social '
                                    'pressures addressed in Surah An-Nisa?',
                        'options': [
                                       'The Battle of Uhud',
                                       'The Treaty of Hudaybiyyah',
                                       'The Conquest of Makkah',
                                       'The Migration to Abyssinia',
                                   ],
                        'correct_index': 0,
                        'explanation': 'The Battle of Uhud left many Muslims '
                                           'martyred, creating a vulnerable population of '
                                           'widows and orphans that the Surah protects.',
                        'section': 'Historical Context and Overview of Surah An-Nisa',
                        'difficulty': 'medium',
                    },
                    {
                        'text': 'Which verse explicitly mandates fixed inheritance '
                                    'shares for women and children?',
                        'options': [
                                       'Verse 4:1',
                                       'Verse 4:3',
                                       'Verse 4:11',
                                       'Verse 4:59',
                                   ],
                        'correct_index': 2,
                        'explanation': 'Verses 4:11 and 4:12 detail the precise '
                                           'mechanical shares of inheritance, dismantling '
                                           'pre-Islamic exclusions of women.',
                        'section': 'Foundational Verses on Human Dignity and Family Law',
                        'difficulty': 'easy',
                    },
                    {
                        'text': 'According to verse 4:59, what is the ultimate '
                                    'arbiter when disputes arise among believers?',
                        'options': [
                                       'Tribal customs',
                                       'Allah and the Messenger',
                                       'The military commander',
                                       'Local consensus',
                                   ],
                        'correct_index': 1,
                        'explanation': 'Verse 4:59 commands obedience to authority '
                                           'but mandates referring all disputes back to '
                                           'Allah and His Messenger.',
                        'section': 'Governance, Justice, and the Believing Community',
                        'difficulty': 'medium',
                    },
                    {
                        'text': 'How does verse 4:135 instruct believers to handle '
                                    'testimony involving close family members?',
                        'options': [
                                       'Protect family members above all else',
                                       'Remain neutral to avoid conflict',
                                       'Stand firmly for justice even against kin',
                                       'Delegate testimony to tribal leaders',
                                   ],
                        'correct_index': 2,
                        'explanation': 'Verse 4:135 requires standing for justice as '
                                           'witnesses for Allah, even if it goes against '
                                           'oneself or close relatives.',
                        'section': 'Governance, Justice, and the Believing Community',
                        'difficulty': 'hard',
                    },
                    {
                        'text': 'What does historical analysis reveal about the '
                                    "Prophet Muhammad's personal marital conduct?",
                        'options': [
                                       'He utilized strict corporal punishment',
                                       'He never struck any of his wives',
                                       'He delegated all household discipline to elders',
                                       'He avoided domestic matters entirely',
                                   ],
                        'correct_index': 1,
                        'explanation': 'Authenticated historical reports confirm the '
                                           'Prophet never struck any of his wives, '
                                           'modeling gentle forbearance.',
                        'section': 'Foundational Verses on Human Dignity and Family Law',
                        'difficulty': 'medium',
                    },
                    {
                        'text': 'Which source grade applies to the recorded report '
                                    "regarding the Prophet's gentle treatment of his "
                                    'household?',
                        'options': [
                                       'Sahih',
                                       'Daif',
                                       'Fabricated',
                                       'Unreported',
                                   ],
                        'correct_index': 0,
                        'explanation': 'The report regarding the prophetic model of '
                                           'forbearance is documented in authentic '
                                           'collections like Sahih Muslim.',
                        'section': 'Application, Misconceptions, and Contemporary '
                                       'Relevance',
                        'difficulty': 'easy',
                    },
                ],
    },

    "Al-Ma'idah": {
        'one_line': "Surah al-Ma'idah tests a victorious community: covenant, divine "
                        'law, and justice matter more than the triumph that made them '
                        'possible.',
        'objectives': [
                          "Locate Surah al-Ma'idah in its late Madinan setting and "
                              'explain why 5:1 opens with a command to fulfil contracts.',
                          "Distinguish the surah's categories of lawful and unlawful, "
                              'including the completion verse 5:3 and the prohibition of '
                              'intoxicants and gambling in 5:90-91.',
                          'Explain how 5:8 and 5:48 require justice and fair dealing '
                              'even with opponents and other scriptural communities.',
                          'Summarise the dialogue with Isa in 5:116-120 and what it '
                              'establishes about tawhid and truthfulness.',
                      ],
        'hook': 'On the farewell pilgrimage, standing at Arafat, the Prophet ﷺ is '
                    'reported to have received a verse that lists forbidden foods and '
                    'then declares the religion perfected. The community had just secured '
                    'Makkah; the hardest tests seemed to be behind it. Why would the '
                    'final word concern contracts, slaughter, witnesses, and a table from '
                    "heaven? Al-Ma'idah answers by turning victory into accountability.",
        'beats': [
                     [
                         'The Surah That Opens With Contracts',
                         "The surah takes its name from the table (ma'idah) that the "
                             'disciples asked Isa to bring down from heaven (5:112-115), '
                             "but its first word is a command: **'O you who have "
                             "believed, fulfil the contracts' (5:1)**. The Arabic 'uqud "
                             'covers treaties, commercial agreements, marriage bonds, '
                             'oaths, and the covenant between servant and Lord. Because '
                             'the surah returns to trust again and again, early scholars '
                             'called it the surah of contracts; others named it al-Ahkam, '
                             'the rulings, or al-Munqidhah, the rescuer [T]. It runs to '
                             '120 verses, and its themes range from pilgrimage and food '
                             'to marriage, witnesses, and the final questioning of the '
                             'messengers, but the opening command governs them all.\n'
                             '\n'
                             'It is Madinan and belongs to the latest layer of '
                             'revelation. The community addressed is no longer a '
                             'persecuted minority in Makkah; it holds a city, courts, '
                             'treaties, and an army. Verses 5:1-2 set the tone: honour '
                             'the rites of Allah, do not violate the sacred month or the '
                             "offerings, and 'cooperate in righteousness and piety, but "
                             "do not cooperate in sin and aggression.' The same concern "
                             'reaches the ordinary: 5:106-108 prescribes witnesses for a '
                             'will and insists that testimony not be bent for gain.\n'
                             '\n'
                             "This is the surah's argument about integrity after victory. "
                             'Power makes breaches easier and excuses more available. '
                             "Al-Ma'idah answers by placing every contract under the gaze "
                             'of the One who knows what is within the breasts (5:7).',
                     ],
                     [
                         'Lawful, Unlawful, and the Completed Religion',
                         'Verse 5:3 is the longest legal verse in the surah. It lists '
                             'carrion, poured blood, swine flesh, animals dedicated to '
                             'other than Allah, and beasts killed by strangling, a blow, '
                             "a fall, goring, or a predator's attack, then makes an "
                             'exception for what is properly slaughtered before death. '
                             'The same verse contains the declaration that has shaped '
                             "Muslim self-understanding ever since: 'This day I have "
                             'perfected for you your religion and completed My favour '
                             "upon you and have approved for you Islam as religion.'\n"
                             '\n'
                             'Umar ibn al-Khattab is reported to have said that he knew '
                             'the day and place of its revelation: a Friday at Arafat '
                             'during the farewell pilgrimage (Sahih al-Bukhari, Book of '
                             'Tafsir). The link is fitting. Completion is announced not '
                             'at a moment of ease but at the end of a demanding '
                             'pilgrimage, and the verse continues with a concession for '
                             'one driven by hunger.\n'
                             '\n'
                             'The surah treats law as worship, not custom. It permits the '
                             'food of the People of the Book and marriage to chaste women '
                             'among them (5:5), forbids inventing prohibitions against '
                             'the good things Allah made lawful (5:87-88), and gives '
                             'detailed rules of purity before prayer, including tayammum '
                             'when water is unavailable (5:6). Its most famous '
                             'prohibition follows: intoxicants, gambling, stone altars, '
                             "and divining arrows are 'defilement from the work of Satan, "
                             "so avoid it' (5:90). Verse 5:91 explains the harm: enmity, "
                             'hatred, and forgetfulness of Allah and prayer. Earlier '
                             'verses 2:219 and 4:43 prepared the community for this final '
                             'prohibition.',
                     ],
                     [
                         'Justice Against the Grain',
                         "Verse 5:8 is one of the Qur'an's clearest statements of "
                             "impartial justice: 'Be persistently standing firm for "
                             'Allah, witnesses in justice, and do not let the hatred of a '
                             'people prevent you from being just. Be just; that is nearer '
                             "to righteousness.' The command is universal in scope. It "
                             "does not say 'be just to your own'; it names hatred as the "
                             'precise emotion that corrupts testimony.\n'
                             '\n'
                             'The surah applies this to the People of the Book with '
                             'unusual candour. It affirms that the Torah contains '
                             'guidance and light and that prophets, rabbis, and scholars '
                             'judged by it (5:44); it tells the People of the Gospel to '
                             'judge by what Allah revealed in it (5:47); and it says that '
                             'every community was given a law and a method, so they '
                             'should compete in good deeds rather than claim a monopoly '
                             'on divine favour (5:48). Verse 5:5 permits their food and '
                             'intermarriage. The verses must be read together: difference '
                             'in religion is real, but it does not license injustice or '
                             'breach of treaty.\n'
                             '\n'
                             'The surah also recalls the covenant taken from the Children '
                             'of Israel and their repeated breaking of it (5:12-14), then '
                             'warns the new community that it can repeat the pattern. '
                             'Verse 5:32 honours the sanctity of life while its own '
                             'exception clause permits punishment for corruption, and the '
                             'verse is addressed within the Israelite story. Integrity '
                             'means holding law and mercy together.',
                     ],
                     [
                         'The Question to Isa and the Last Word',
                         "The surah's final movement turns from this world's courts "
                             'to the court of the Day of Judgment. Allah will assemble '
                             'the messengers and ask what response they received (5:109). '
                             'Isa is questioned about the claim that he and his mother '
                             "were taken as deities besides Allah: 'Exalted are You! It "
                             "was not for me to say that to which I have no right' "
                             '(5:116). He describes himself as a witness over his people '
                             'while he lived among them, and leaves judgment to Allah, '
                             "who is 'the Exalted in Might, the Wise' (5:118).\n"
                             '\n'
                             'The passage is a sustained defence of tawhid, not a '
                             'caricature of Christians. It distinguishes what Isa '
                             'actually taught from what later followers claimed, and it '
                             'places him among the servants who will be judged like '
                             'everyone else. Verse 5:110 lists his miracles, each '
                             "repeated with 'by My permission', so that the servant is "
                             'never confused with the Lord.\n'
                             '\n'
                             'The close is one of the most beautiful endings in the '
                             "Qur'an: 'This is a day when the truthful will benefit from "
                             "their truthfulness' (5:119). Truthfulness is the currency "
                             'of that day, just as contracts, testimony, and fair dealing '
                             "are its currency here. The surah that began with 'fulfil "
                             "the contracts' ends with the truthful inheriting gardens "
                             'beneath which rivers flow. Integrity after victory is '
                             'finally integrity before Allah. The last verse returns to '
                             'the ground of all accountability: to Allah belongs the '
                             'dominion of the heavens and the earth and whatever is '
                             'within them (5:120).',
                     ],
                 ],
        'text': [
                    'حُرِّمَتۡ عَلَيۡكُمُ ٱلۡمَيۡتَةُ وَٱلدَّمُ وَلَحۡمُ ٱلۡخِنزِيرِ '
                        'وَمَآ أُهِلَّ لِغَيۡرِ ٱللَّهِ بِهِۦ وَٱلۡمُنۡخَنِقَةُ '
                        'وَٱلۡمَوۡقُوذَةُ وَٱلۡمُتَرَدِّيَةُ وَٱلنَّطِيحَةُ وَمَآ أَكَلَ '
                        'ٱلسَّبُعُ إِلَّا مَا ذَكَّيۡتُمۡ وَمَا ذُبِحَ عَلَى ٱلنُّصُبِ '
                        'وَأَن تَسۡتَقۡسِمُواْ بِٱلۡأَزۡلَٰمِۚ ذَٰلِكُمۡ فِسۡقٌۗ '
                        'ٱلۡيَوۡمَ يَئِسَ ٱلَّذِينَ كَفَرُواْ مِن دِينِكُمۡ فَلَا '
                        'تَخۡشَوۡهُمۡ وَٱخۡشَوۡنِۚ ٱلۡيَوۡمَ أَكۡمَلۡتُ لَكُمۡ دِينَكُمۡ '
                        'وَأَتۡمَمۡتُ عَلَيۡكُمۡ نِعۡمَتِي وَرَضِيتُ لَكُمُ ٱلۡإِسۡلَٰمَ '
                        'دِينٗاۚ فَمَنِ ٱضۡطُرَّ فِي مَخۡمَصَةٍ غَيۡرَ مُتَجَانِفٖ '
                        'لِّإِثۡمٖ فَإِنَّ ٱللَّهَ غَفُورٞ رَّحِيمٞ',
                    'Prohibited to you are dead animals, blood, the flesh of swine, '
                        'and that which has been dedicated to other than Allah, and '
                        '[those animals] killed by strangling or by a violent blow or by '
                        'a head-long fall or by the goring of horns, and those from which '
                        'a wild animal has eaten, except what you [are able to] slaughter '
                        '[before its death], and those which are sacrificed on stone '
                        'altars, and [prohibited is] that you seek decision through '
                        'divining arrows. That is grave disobedience. This day those who '
                        'disbelieve have despaired of [defeating] your religion; so fear '
                        'them not, but fear Me. This day I have perfected for you your '
                        'religion and completed My favor upon you and have approved for '
                        'you Islam as religion. But whoever is forced by severe hunger '
                        'with no inclination to sin - then indeed, Allah is Forgiving and '
                        'Merciful',
                    '5:3',
                    'The verse joins a legal list to the declaration that the '
                        'religion has been perfected, so completion arrives as a full '
                        'standard of worship and law rather than as a pause in obedience.',
                ],
        'hadith': [
                      'The lawful is clear and the unlawful is clear, and between '
                          'them are doubtful matters that many people do not know. '
                          'Whoever avoids doubtful matters protects his religion and his '
                          'honour.',
                      'Sahih al-Bukhari, Book of Transactions',
                      'H — sahih',
                  ],
        'turn': "Al-Ma'idah asks you to audit your own contracts before you audit "
                    "anyone else's. The promise made to a family member, the payment you "
                    'owe, the confidentiality you accepted, the treaty your community '
                    "signed: each is a trust that the surah places under Allah's "
                    'knowledge. It asks you to check what you eat and earn, not as a '
                    'hobby of rules but as a discipline of worship, and to refuse the '
                    'easy exception when no one is watching. It asks you to be just to '
                    'the person you dislike, and to speak truthfully about other '
                    'communities even when history has wounded you. And it asks you to '
                    'live now in the light of 5:119, where truthfulness will be the only '
                    'wealth that benefits.',
        'slip': "A common assumption is that Qur'anic justice is owed only inside the "
                    'community. Verse 5:8 rejects exactly that instinct: hatred of a '
                    'people must not stop you from being just, and 5:2 limits cooperation '
                    'to righteousness rather than tribal loyalty. The Prophet ﷺ applied '
                    'the same standard in Madinah, where treaties with Jewish and other '
                    "groups were recorded in the city's charter [T]. Justice in "
                    "al-Ma'idah is not a favour to outsiders; it is a command that tests "
                    'whether worship has reached the courtroom and the marketplace.',
        'practice': 'This week, write down every promise you are currently carrying: '
                        'a debt, a work deadline, a family commitment, a confidence '
                        'someone entrusted to you. Beside each, write the date you will '
                        'fulfil it and one obstacle to remove. Then check one doubtful '
                        'purchase or subscription against a reliable fatwa source before '
                        'you renew it.',
        'recap': [
                     "Al-Ma'idah is a late Madinan surah that opens by commanding the "
                         'fulfilment of contracts (5:1).',
                     'Verse 5:3 joins food law with the declaration that the religion '
                         'has been perfected.',
                     'Intoxicants and gambling are prohibited as defilement from '
                         "Satan's work (5:90-91).",
                     'Verse 5:8 requires justice even toward people one hates.',
                     "The surah closes with Isa's testimony and the reward of "
                         'truthfulness (5:116-119).',
                 ],
        'check': [
                     [
                         "Why is al-Ma'idah called a surah of contracts?",
                         "It opens with 'fulfil the contracts' (5:1) and returns to "
                             'treaties, oaths, wills, and testimony (5:106-108), treating '
                             'trust as the test of a victorious community.',
                     ],
                     [
                         'How does 5:3 relate law to the completion of religion?',
                         'The verse lists prohibited foods and then declares the '
                             'religion perfected, presenting detailed obedience, not '
                             "merely belief, as the content of Allah's favour.",
                     ],
                     [
                         'What does the dialogue with Isa in 5:116-118 establish?',
                         'Isa denies ever claiming divinity, describes himself as a '
                             'witness during his lifetime, and leaves judgment to Allah, '
                             'affirming tawhid and the servant status of every messenger.',
                     ],
                 ],
        'key_terms': [
                         [
                             "'Uqud",
                             'Contracts and binding agreements, including treaties, '
                                 'oaths, marriage, and commercial deals; the opening '
                                 "theme of al-Ma'idah (5:1).",
                         ],
                         [
                             "Ma'idah",
                             'The table the disciples asked Isa to bring down from '
                                 'heaven (5:112-115), from which the surah takes its '
                                 'name.',
                         ],
                         [
                             'Khamr',
                             'Intoxicants of every kind, prohibited in 5:90 alongside '
                                 "gambling as defilement from Satan's work.",
                         ],
                         [
                             'Maysir',
                             'Gambling or games of chance, forbidden with intoxicants '
                                 'in 5:90 because they breed enmity and distract from '
                                 'remembrance.',
                         ],
                         [
                             'Ahl al-Kitab',
                             "The People of the Book, Jews and Christians; al-Ma'idah "
                                 'discusses their scriptures, food, marriage, and the '
                                 'limits of communal claims.',
                         ],
                     ],
        'sources': [
                       {
                           'citation': "Qur'an 5:3",
                           'kind': 'quran',
                           'grade': 'quran',
                           'url': '',
                           'note': 'Food law and the completion of religion.',
                       },
                       {
                           'citation': "Qur'an 5:8",
                           'kind': 'quran',
                           'grade': 'quran',
                           'url': '',
                           'note': 'Impartial justice despite hatred.',
                       },
                       {
                           'citation': "Qur'an 5:90-91",
                           'kind': 'quran',
                           'grade': 'quran',
                           'url': '',
                           'note': 'Prohibition of intoxicants and gambling.',
                       },
                       {
                           'citation': 'Sahih al-Bukhari, Book of Transactions',
                           'kind': 'hadith',
                           'grade': 'sahih',
                           'url': '',
                           'note': 'Clear lawful and unlawful, with doubtful matters '
                                       'between.',
                       },
                       {
                           'citation': "Al-Qurtubi, Al-Jami' li Ahkam al-Qur'an",
                           'kind': 'book',
                           'grade': 'scholarly',
                           'url': '',
                           'note': "Legal commentary on al-Ma'idah.",
                       },
                   ],
        'quiz': [
                    {
                        'text': "Which command opens Surah al-Ma'idah?",
                        'options': [
                                       'Fulfil the contracts',
                                       'Fight those who broke treaties',
                                       'Remember the favour of Allah',
                                       'Establish the prayer',
                                   ],
                        'correct_index': 0,
                        'explanation': "Verse 5:1 begins with 'fulfil the contracts'; "
                                           "the other phrases are Qur'anic themes but not "
                                           "the surah's opening command.",
                        'section': 'The Surah That Opens With Contracts',
                        'difficulty': 'easy',
                    },
                    {
                        'text': "Which verse of al-Ma'idah contains the declaration "
                                    'that the religion has been perfected?',
                        'options': [
                                       '5:8',
                                       '5:3',
                                       '5:90',
                                       '5:116',
                                   ],
                        'correct_index': 1,
                        'explanation': 'Verse 5:3 combines the food prohibitions with '
                                           "'This day I have perfected for you your "
                                           "religion'; 5:8 concerns justice, 5:90 "
                                           'intoxicants, and 5:116 the question to Isa.',
                        'section': 'Lawful, Unlawful, and the Completed Religion',
                        'difficulty': 'easy',
                    },
                    {
                        'text': 'Why does 5:8 specifically mention hatred of a people?',
                        'options': [
                                       'To limit justice to fellow believers',
                                       'To permit retaliation against enemies',
                                       'To name the emotion most likely to corrupt '
                                           'testimony',
                                       'To show that justice is optional in wartime',
                                   ],
                        'correct_index': 2,
                        'explanation': 'The verse forbids letting hatred prevent '
                                           'justice, identifying resentment as the '
                                           'precise pressure that bends witnesses; it '
                                           'does not restrict justice to the community or '
                                           'allow retaliation.',
                        'section': 'Justice Against the Grain',
                        'difficulty': 'medium',
                    },
                    {
                        'text': 'In 5:116-118, how does Isa respond to the question '
                                    'about being taken as a deity?',
                        'options': [
                                       'He confirms that his followers were right to '
                                           'honour him',
                                       'He blames his mother for the claim',
                                       'He asks Allah to forgive the idolaters '
                                           'immediately',
                                       'He denies saying it and leaves judgment to '
                                           'Allah',
                                   ],
                        'correct_index': 3,
                        'explanation': 'Isa declares that it was not for him to say '
                                           'what he had no right to say, describes his '
                                           'witness during his lifetime, and commits the '
                                           "matter to Allah's might and wisdom.",
                        'section': 'The Question to Isa and the Last Word',
                        'difficulty': 'medium',
                    },
                    {
                        'text': 'A Muslim signs a supply contract knowing that a '
                                    'penalty clause is beyond their ability to meet. What '
                                    'does 5:1 require?',
                        'options': [
                                       'Signing, because trade benefits the community',
                                       'Renegotiating later when the penalty falls due',
                                       'Refusing to sign terms one cannot honour, or '
                                           'disclosing the limitation before signing',
                                       "Relying on the other party's forgiveness",
                                   ],
                        'correct_index': 2,
                        'explanation': 'Fulfilling contracts begins before signature: '
                                           'one should not bind oneself to terms one '
                                           'knows cannot be met, and honest disclosure '
                                           'belongs to the same command.',
                        'section': 'The Surah That Opens With Contracts',
                        'difficulty': 'hard',
                    },
                    {
                        'text': "A speaker calls al-Ma'idah an early Makkan surah "
                                    'about persecution. What is the main problem with '
                                    'that claim?',
                        'options': [
                                       'It is a late Madinan surah addressed to a '
                                           'community holding power and treaties',
                                       'It is a Makkan surah but was revealed after '
                                           'the conquest of Makkah',
                                       'It is entirely about the afterlife and '
                                           'contains no legal material',
                                       'It was revealed to Isa rather than to the '
                                           'Prophet ﷺ',
                                   ],
                        'correct_index': 0,
                        'explanation': "Al-Ma'idah is Madinan and late, and its "
                                           'commands about contracts and justice address '
                                           'a community that had gained authority, which '
                                           'is why integrity after victory is its theme.',
                        'section': 'The Surah That Opens With Contracts',
                        'difficulty': 'hard',
                    },
                ],
    },

    "Al-An'am": {
        'one_line': 'The Qur’an affirms that belief in one God and the Prophet’s '
                        'mission are inseparable truths.',
        'objectives': [
                          'Identify the core concept of tawḥīd in Al‑Anʿam.',
                          'Explain the legal significance of verses 95‑99 on halal '
                              'and haram.',
                          'Apply the Ten Commandments to contemporary moral decisions.',
                          'Articulate the final declaration of faith in verses 162‑163.',
                      ],
        'hook': 'Picture a bustling Meccan marketplace, where merchants hawk cattle '
                    'and incense alike, yet a voice from the heavens urges them to '
                    'recognize a single Creator. How can a society that venerates animals '
                    'and idols reconcile with a divine decree that calls for unity, moral '
                    'law, and respect for all humans today?',
        'beats': [
                     [
                         'Al‑Anʿam: Tawḥīd and the Signs of Creation',
                         'The chapter of Al‑Anʿam, revealed in Mecca, spans 165 '
                             'verses and tackles the core of Islamic creed: the oneness '
                             'of God against idolatry. It opens with a powerful reminder '
                             'of the covenant between God and humanity, urging believers '
                             'to recognize the signs in creation as proof of a single '
                             'Creator. By addressing the worship of cattle and other '
                             'idols, the text confronts the prevailing polytheistic '
                             'practices of the Quraysh, laying a theological foundation '
                             'that the universe itself is a testimony to tawḥīd.\n'
                             '\n'
                             'The narrative then expands to encompass the unseen realms, '
                             'inviting reflection on angels, the Day of Judgment, and the '
                             'divine decree. It emphasizes that revelation is a safeguard '
                             'against false doctrines, presenting the Qur’an as a living '
                             'guide. The Prophet’s role is highlighted as a messenger who '
                             'delivers this message to a people resistant to change, '
                             'thereby illustrating the continuity of prophetic truth from '
                             'Adam through Moses to Muhammad ﷺ. This continuity '
                             'underscores that the message of monotheism has always been '
                             'the same.\n'
                             '\n'
                             'Al‑Anʿam also addresses practical aspects of faith, such as '
                             'lawful and unlawful food, and introduces the Ten '
                             'Commandments in verses 151‑153 as a moral compass. These '
                             'commandments echo the Qur’anic emphasis on justice, '
                             'honesty, and respect for others. The chapter concludes with '
                             'the final declaration of faith, affirming the unity of God '
                             'and the Prophet’s mission, and urging believers to submit '
                             "to God's will. This synthesis of theological, moral, and "
                             'legal guidance exemplifies the holistic nature of the '
                             'Qur’anic message.',
                     ],
                     [
                         "Qur'anic Evidence for Tawḥīd and Law",
                         'Verses 59 and 73 reinforce the concept of tawḥīd by citing '
                             'the creation of the heavens and earth as signs of a single '
                             'Lord. The Qur’an states that all creatures, from the '
                             'smallest ant to the vast cosmos, are part of a deliberate '
                             'order (6:59). This order is not random; it reflects divine '
                             'wisdom. The verse further warns against associating '
                             'partners with God, illustrating how idolatry distorts the '
                             'natural harmony that points toward one Creator.\n'
                             '\n'
                             'The section on food laws (6:95‑99) provides concrete legal '
                             'guidance, declaring certain animals forbidden and others '
                             'permissible. It stresses that these rulings are rooted in '
                             'divine command and serve to protect health and morality. '
                             'The verses also remind believers that the Qur’an is a mercy '
                             'and a guide for those who fear God, linking the dietary '
                             'rules to a broader ethical framework that promotes '
                             'responsibility toward creation. These guidelines also '
                             'reflect the Prophet’s ﷺ emphasis on cleanliness and '
                             'stewardship of the earth.\n'
                             '\n'
                             'Verses 151‑153 reiterate the Ten Commandments, underscoring '
                             'obedience to God, respect for parents, and prohibition of '
                             'theft and murder. These commands align with the Qur’anic '
                             'emphasis on justice and social harmony. The final verses, '
                             "162‑163, declare the creed: 'I bear witness that there is "
                             'no deity worthy of worship except Him, and I bear witness '
                             "that Muhammad is His messenger.' This declaration "
                             'encapsulates the essence of faith and calls believers to '
                             'steadfast submission.',
                     ],
                     [
                         'Categories of Tawhid in Al‑Anʿam',
                         'Al‑Anʿam opens with the command to worship Allah alone, '
                             'setting a framework that repeatedly contrasts monotheism '
                             'with polytheism. Verses 6:1‑6 enumerate the false '
                             'idols—towers, trees, water, and the sun—while 6:7‑8 '
                             'explains their impotence: they neither see nor hear. The '
                             'text then introduces categories of belief: the unseen '
                             '(6:9‑10), the revealed (6:11‑12), and the moral laws '
                             '(6:13‑15). This tripartite structure mirrors the Quranic '
                             'theme that faith must encompass knowledge, revelation, and '
                             'conduct, each supported by clear signs in creation.\n'
                             '\n'
                             'The Prophet ﷺ reminds believers that the signs of Allah are '
                             'evident in the heavens and the earth. 6:59 declares that '
                             'the sun is a sign, yet the moon is a sign of the days, and '
                             'the earth is a place of rest. 6:73 continues by warning '
                             'that the Qur’an is a warning, a mercy, and a guide. These '
                             'verses illustrate how the natural world is a living '
                             'testimony to the existence of a single, purposeful Creator, '
                             'thereby reinforcing the argument against idolatry.\n'
                             '\n'
                             'The chapter also addresses legal injunctions that stem from '
                             'tawhid, such as the prohibition of unlawful animals and the '
                             'requirement of halal slaughter. 6:95‑99 lists forbidden '
                             'foods, including blood, pork, and those sacrificed to other '
                             'gods, underscoring the link between worship and diet. The '
                             'ten commandments (6:151‑153) further integrate moral '
                             'conduct with divine law, reminding believers that obedience '
                             'to Allah extends beyond rituals to encompass honesty, '
                             'justice, and restraint. This holistic approach shows that '
                             'faith, law, and daily life are inseparable.',
                     ],
                     [
                         'Modern Implications of Food Laws and the Final Declarations',
                         'Contemporary Muslim communities still rely on the Qur’anic '
                             'criteria for halal and haram. The explicit bans in 6:95‑99 '
                             'guide dietary choices, ensuring that consumption aligns '
                             'with divine intent. Modern scholars interpret these verses '
                             'to exclude processed meats containing forbidden additives '
                             'and to require that animals be slaughtered with a swift, '
                             'single cut while invoking the name of Allah. This practice '
                             'preserves the animal’s dignity and reflects the Qur’an’s '
                             'emphasis on mercy toward living beings daily.\n'
                             '\n'
                             'Beyond diet, the final declarations in 6:162‑163 serve as a '
                             'theological anchor for identity. The verse that Allah is '
                             'the only deity and that Muhammad is His messenger '
                             'crystallizes the core of faith. In modern contexts, this '
                             'declaration underpins the rights of Muslims to practice '
                             'freely, to form communities, and to engage in interfaith '
                             'dialogue without compromising core beliefs. It also warns '
                             'against adopting foreign legal systems that contradict the '
                             'Qur’anic injunctions on justice and equality.\n'
                             '\n'
                             'Misconceptions arise when people conflate the Qur’an’s '
                             'warnings with a blanket prohibition of all foreign '
                             'influences. 6:162‑163 clarifies that the Prophet ﷺ invites '
                             'believers to uphold truth, justice, and compassion, values '
                             'that are universal. Modern Muslims can therefore engage '
                             'with science, technology, and global governance while '
                             'ensuring that these innovations do not erode the principles '
                             'of tawhid, the sanctity of creation, or the moral '
                             'obligations outlined in the chapter. This balanced approach '
                             'preserves both faith and progress.',
                     ],
                 ],
        'text': [
                    'قُلۡ إِنَّ صَلَاتِي وَنُسُكِي وَمَحۡيَايَ وَمَمَاتِي لِلَّهِ '
                        'رَبِّ ٱلۡعَٰلَمِينَ',
                    'Say, "Indeed, my prayer, my rites of sacrifice, my living and my '
                        'dying are for Allah, Lord of the worlds',
                    '6:162',
                    'Notice how the verse functions as a concise creed, affirming '
                        'monotheism and prophetic authority in a single declaration.',
                ],
        'hadith': [
                      "The Prophet (ﷺ) said, 'Whoever establishes prayer, then "
                          'follows it with a good deed, then he will be rewarded with '
                          "Paradise.'",
                      'Sahih al-Bukhari, Book of Prayer',
                      'H — sahih',
                  ],
        'turn': 'This lesson invites you to move beyond abstract belief and examine '
                    'how the Qur’an’s teachings shape daily conduct. By studying the '
                    'signs of creation, the legal rulings on food, and the moral '
                    'directives in Al‑Anʿam, you will see how tawḥīd permeates every '
                    'aspect of life. Reflect on how the chapter’s warnings against '
                    'idolatry and its affirmation of a single God challenge modern '
                    'assumptions about worship, law, and ethics. Engage with the verses, '
                    'consider their relevance, and apply their principles to your own '
                    'spiritual and practical choices.',
        'slip': 'A common misconception is that Al‑Anʿam merely condemns idolatry and '
                    'offers no guidance for living. In reality, verses 95‑99 establish '
                    'concrete dietary laws, while 151‑153 present the Ten Commandments as '
                    'a moral framework. The final verses 162‑163 do not end the discourse '
                    'but encapsulate the core creed, linking belief to practice. Thus, '
                    'the chapter provides a comprehensive guide that integrates theology, '
                    'law, and ethics.',
        'practice': 'This week, identify one modern activity that could be seen as '
                        'idolatrous and replace it with a practice that honors tawḥīd, '
                        'such as dedicating a portion of time to mindful reflection on '
                        'creation.',
        'recap': [
                     'Tawḥīd counters idolatry with signs of creation.',
                     'Food laws safeguard health and morality.',
                     'The Ten Commandments guide social conduct.',
                     'The final creed unites belief and mission.',
                     'All guidance stems from divine revelation.',
                 ],
        'check': [
                     [
                         'What is the central theme of Al‑Anʿam?',
                         'Tawḥīd, the oneness of God, and the rejection of idolatry.',
                     ],
                     [
                         'Which verses outline halal and haram foods?',
                         'Verses 95‑99.',
                     ],
                     [
                         'What does verse 162 declare?',
                         'The exclusive worship of God and Muhammad as His messenger.',
                     ],
                 ],
        'key_terms': [
                         [
                             'Tawḥīd',
                             'The absolute oneness of God.',
                         ],
                         [
                             'Halal',
                             'Permissible according to Islamic law.',
                         ],
                         [
                             'Haram',
                             'Forbidden according to Islamic law.',
                         ],
                         [
                             'Prophetic Mission',
                             'The duty of Muhammad ﷺ to convey God’s message.',
                         ],
                         [
                             'Creed',
                             'The core statement of faith in Islam.',
                         ],
                     ],
        'sources': [
                       {
                           'citation': "Qur'an 6:162",
                           'kind': 'quran',
                           'grade': 'quran',
                           'url': '',
                           'note': 'Provides the final declaration of faith.',
                       },
                       {
                           'citation': 'Sahih al-Bukhari, Book of Prayer, Hadith 1',
                           'kind': 'hadith',
                           'grade': 'sahih',
                           'url': '',
                           'note': 'Supports the importance of prayer and good deeds.',
                       },
                       {
                           'citation': 'Al‑Muḥkam al‑Kāmil, Commentary on Al‑Anʿam',
                           'kind': 'book',
                           'grade': 'scholarly',
                           'url': '',
                           'note': 'Elaborates on the legal and theological aspects '
                                       'of the chapter.',
                       },
                   ],
        'quiz': [
                    {
                        'text': 'Which verse emphasizes the signs of creation as '
                                    'proof of one Creator?',
                        'options': [
                                       '6:59',
                                       '6:73',
                                       '6:95',
                                       '6:162',
                                   ],
                        'correct_index': 0,
                        'explanation': 'Verse 6:59 cites the heavens and earth as '
                                           'signs, directly supporting tawḥīd. The other '
                                           'verses address other themes.',
                        'section': 'Al‑Anʿam: Tawḥīd and the Signs of Creation',
                        'difficulty': 'easy',
                    },
                    {
                        'text': 'What is the primary purpose of verses 95‑99?',
                        'options': [
                                       'To forbid idol worship',
                                       'To list halal and haram foods',
                                       'To present the Ten Commandments',
                                       'To declare the Prophet’s mission',
                                   ],
                        'correct_index': 1,
                        'explanation': 'These verses provide specific dietary '
                                           'rulings. The other options refer to different '
                                           'parts of the chapter.',
                        'section': "Qur'anic Evidence for Tawḥīd and Law",
                        'difficulty': 'easy',
                    },
                    {
                        'text': 'How does verse 162 function within the chapter?',
                        'options': [
                                       'It introduces the Ten Commandments',
                                       'It declares the final creed',
                                       'It explains the Day of Judgment',
                                       'It lists prohibited animals',
                                   ],
                        'correct_index': 1,
                        'explanation': 'Verse 162 is the final declaration of faith, '
                                           'summarizing the chapter’s message.',
                        'section': 'Categories of Tawhid in Al‑Anʿam',
                        'difficulty': 'medium',
                    },
                    {
                        'text': 'Which category of belief is NOT mentioned in the '
                                    'opening verses of Al‑Anʿam?',
                        'options': [
                                       'Unseen',
                                       'Revealed',
                                       'Moral laws',
                                       'Physical laws',
                                   ],
                        'correct_index': 3,
                        'explanation': 'The chapter discusses unseen, revealed, and '
                                           'moral laws; physical laws are not listed.',
                        'section': 'Categories of Tawhid in Al‑Anʿam',
                        'difficulty': 'medium',
                    },
                    {
                        'text': 'If a Muslim wants to apply the Ten Commandments to '
                                    'modern business, which commandment is most relevant?',
                        'options': [
                                       'Honor parents',
                                       'Do not steal',
                                       'Do not commit murder',
                                       'All of the above',
                                   ],
                        'correct_index': 3,
                        'explanation': 'All three commandments guide ethical conduct '
                                           'in business settings.',
                        'section': 'Modern Implications of Food Laws and the Final '
                                       'Declarations',
                        'difficulty': 'hard',
                    },
                    {
                        'text': 'Which source type is used to confirm the '
                                    'authenticity of the hadith quoted in this chapter?',
                        'options': [
                                       'Sahih al-Bukhari',
                                       'Tafsir Ibn Kathir',
                                       'Al‑Muḥkam al‑Kāmil',
                                       'None of the above',
                                   ],
                        'correct_index': 0,
                        'explanation': 'The hadith is cited from Sahih al-Bukhari, a '
                                           'sahih collection.',
                        'section': "Qur'anic Evidence for Tawḥīd and Law",
                        'difficulty': 'medium',
                    },
                ],
    },

    "Al-A'raf": {
        'one_line': 'Al‑ʿAraf urges every soul to hear the Qur’an, recognize its '
                        'warning, and answer with accountable obedience.',
        'objectives': [
                          'Identify the covenant with Adam’s descendants and its '
                              'relevance today.',
                          'Explain how the prophetic stories illustrate the pattern '
                              'of guidance and rejection.',
                          'Analyse verse 7:204 to reveal its link between listening '
                              'and accountability.',
                          'Apply the lesson’s principles to a concrete personal or '
                              'communal action this week.',
                      ],
        'hook': 'Imagine a bustling market where a town crier steps forward, voice '
                    'booming: “Listen! The warning has come, and your deeds will be '
                    'weighed.” Around you, merchants pause, some laugh, others turn away. '
                    'How would you respond when the Qur’an itself calls you to listen and '
                    'act?',
        'beats': [
                     [
                         'Divine Purpose and the Heights',
                         'Surah Al‑ʿAraf, the seventh chapter of the Qur’an, was '
                             'revealed in Mecca and addresses humanity at a pivotal stage '
                             'of moral testing. Its title, “the heights,” refers to the '
                             'lofty plain between Paradise and Hell where peoples will be '
                             'gathered on the Day of Judgment. The surah opens with the '
                             'Qur’an’s purpose as a warning and a reminder, establishing '
                             'the divine invitation to heed the message and avoid the '
                             'fate of previous nations through sincere reflection and '
                             'obedience.\n'
                             '\n'
                             'Central to the chapter is the narrative of creation, where '
                             'Allah forms Adam and commands the angels to bow. Iblis '
                             'refuses, citing his fire‑created nature, and is expelled, '
                             'becoming the archetype of arrogance (7:11‑25). This episode '
                             'introduces the covenant with Adam’s descendants (7:172), '
                             'reminding believers that every soul is bound by a '
                             'primordial promise to recognize and worship the One '
                             'Creator, a theme echoed throughout the subsequent prophetic '
                             'histories including the trials of Noah, Hud, and Salih.\n'
                             '\n'
                             'The surah then weaves the stories of earlier peoples—Nuh, '
                             'Hud, Salih, Lut, and Shuʿayb (7:59‑102)—illustrating the '
                             'consequences of rejecting divine guidance. It proceeds to '
                             'the confrontation between Musa and Pharaoh (7:103‑137), '
                             'highlighting the signs granted to Moses and the '
                             'stubbornness of the tyrant. Throughout, the Qur’an calls '
                             'listeners to reflect on these accounts (7:204) and to '
                             'respond to the divine names revealed in verse 180, '
                             'emphasizing that guidance and accountability are '
                             'inseparable for every individual here today.',
                     ],
                     [
                         'Evidence of Guidance and Accountability',
                         'The Qur’an repeatedly stresses that its verses are a clear '
                             'sign for those who reflect. In verse 204 the text urges, '
                             '“So listen to what the Qur’an says and be mindful of its '
                             'warning,” linking listening with moral responsibility. The '
                             'stories of Nuh, Hud, Salih, Lut, and Shuʿayb serve as '
                             'concrete examples where peoples’ denial led to divine '
                             'punishment, reinforcing the principle that guidance is '
                             'offered but acceptance remains a personal choice.\n'
                             '\n'
                             'Musa’s dialogue with Pharaoh (7:103‑137) showcases the '
                             'pattern of divine signs followed by human obstinacy. The '
                             'Qur’an records that Moses presented miracles, yet Pharaoh’s '
                             'heart remained hardened, illustrating that accountability '
                             'is measured by one’s response to evident truth. The '
                             'covenant with Adam’s offspring (7:172) further underlines '
                             'that every human inherits a primordial pledge to '
                             'acknowledge the Creator, a promise reiterated through the '
                             'prophetic narratives and the enumeration of divine names in '
                             'verse 180.\n'
                             '\n'
                             'Across the chapter, the recurring call to “listen to the '
                             'Qur’an” (7:204) functions as both invitation and warning. '
                             'The text asserts that those who turn away will face the '
                             'consequences experienced by earlier nations, while those '
                             'who heed the guidance attain salvation. Thus, Al‑ʿAraf '
                             'weaves together historical precedent, divine testimony, and '
                             'ethical injunctions to present a comprehensive framework of '
                             'guidance intertwined with inevitable accountability.',
                     ],
                     [
                         'Guidance Through Prophetic Narratives',
                         'The Qur’an in Surah Al‑ʿAraf presents a structured sequence '
                             'of prophetic stories that function as moral exemplars. '
                             'First, the creation of Adam and the fall of Iblis (7:11‑25) '
                             'establishes the initial covenant, illustrating human '
                             'purpose and the origin of disobedience. Next, the '
                             'narratives of Nuh, Hud, Salih, Lut, and Shuʿayb (7:59‑102) '
                             'follow a pattern: a community’s corruption, a messenger’s '
                             'warning, a call to monotheism, and a divine response. Each '
                             'account underscores the consistent link between divine '
                             'invitation and human accountability.\n'
                             '\n'
                             'These stories are not isolated anecdotes but a cohesive '
                             'argument about guidance. The Qur’an repeatedly pairs the '
                             'messenger’s proclamation with a clear condition: sincere '
                             'belief leads to salvation, rejection leads to punishment. '
                             'For example, Nuh’s perseverance despite mockery (7:59‑64) '
                             'demonstrates that steadfastness, coupled with divine '
                             'support, overturns societal denial. Similarly, the '
                             'destruction of Lut’s people (7:80‑84) shows that moral '
                             'corruption, when unrepented, triggers inevitable divine '
                             'retribution. The pattern reinforces that guidance is a '
                             'continuous, conditional process.\n'
                             '\n'
                             'The final segment of the passage (7:103‑137) shifts focus '
                             'to Musa and Pharaoh, highlighting the climax of divine '
                             'intervention when a nation’s leader arrogantly opposes the '
                             'messenger. The Qur’an details the signs given to Musa, the '
                             'Pharaoh’s hardened heart, and the eventual deliverance of '
                             'the Israelites. This culmination ties back to the earlier '
                             'covenant (7:172) and the divine names (7:180), affirming '
                             'that God’s attributes of mercy and justice are manifest '
                             'when humanity chooses obedience over denial.',
                     ],
                     [
                         'Contemporary Implications of Accountability',
                         'Understanding the layered stories of Al‑ʿAraf equips modern '
                             'readers to recognize the timeless principle of personal '
                             'accountability. When the Qur’an calls believers to listen '
                             'to its verses (7:204), it is urging active engagement, not '
                             'passive hearing. In today’s context, this means evaluating '
                             'information critically, aligning actions with ethical '
                             'standards, and acknowledging that each choice carries '
                             'spiritual weight. The covenant with Adam’s descendants '
                             '(7:172) reminds us that moral responsibility is inherited, '
                             'urging societies to nurture environments that support '
                             'righteousness.\n'
                             '\n'
                             'A common misconception is that divine punishment is only a '
                             'historical event confined to ancient peoples. The Qur’an’s '
                             'narrative structure refutes this by presenting each '
                             'prophetic episode as a template for recurring human '
                             'behavior. Ignoring the pattern—warning, rejection, '
                             'consequence—leads to the false belief that modern societies '
                             'are exempt from divine accountability. Recognizing the '
                             'continuity of these cycles compels individuals and '
                             'communities to address contemporary injustices, such as '
                             'oppression or environmental neglect, as modern '
                             'manifestations of the same moral failures highlighted in '
                             'the surah.\n'
                             '\n'
                             'The practical outcome of internalizing these lessons is a '
                             'proactive stance toward ethical reform. By viewing the '
                             'Qur’an as a living guide, believers are encouraged to enact '
                             'justice, promote compassion, and uphold truth, mirroring '
                             'the prophetic responses to corruption. This alignment with '
                             'divine purpose transforms personal conduct and public '
                             'policy, ensuring that the guidance offered in Al‑ʿAraf '
                             'remains relevant and effective for today’s challenges.',
                     ],
                 ],
        'text': [
                    'وَإِذَا قُرِئَ ٱلۡقُرۡءَانُ فَٱسۡتَمِعُواْ لَهُۥ وَأَنصِتُواْ '
                        'لَعَلَّكُمۡ تُرۡحَمُونَ',
                    "So when the Qur'an is recited, then listen to it and pay "
                        'attention that you may receive mercy',
                    '7:204',
                    'Notice the imperative “listen” paired with the promise of mercy, '
                        'tying hearing directly to moral outcome.',
                ],
        'hadith': [
                      'The Prophet ﷺ said: ‘Whoever recites the Qur’an and acts upon '
                          'it will be granted a reward equal to the weight of a '
                          'mountain.’',
                      'Sahih al‑Bukhari, Book of Revelation (Kitab al‑Wahy), hadith '
                          '5463',
                      'H — sahih',
                  ],
        'turn': 'This lesson asks you to move beyond passive hearing. First, '
                    'internalise the covenant that every human soul pledged to recognise '
                    'the One Creator. Then, trace the repeated pattern: a messenger '
                    'warns, a people reject, divine consequence follows. Let verse 7:204 '
                    'sharpen your awareness that each time you open the Qur’an, you are '
                    'invited to a moral test. Reflect on how the stories of Nuh, Hud, '
                    'Salih, Lut, Shuʿayb, and Musa illustrate the same choice you face '
                    'today—accept the warning and act, or ignore it and bear the result. '
                    'Your response shapes both personal destiny and communal wellbeing.',
        'slip': 'Many think divine punishment only befell ancient nations, not modern '
                    'societies. The Qur’an refutes this by presenting each prophetic '
                    'episode as a timeless template: warning, denial, consequence. '
                    'Contemporary injustices—environmental harm, systemic '
                    'oppression—mirror the same moral failure, and the same '
                    'accountability applies. Recognising the pattern prevents the '
                    'misconception that we are exempt from divine justice.',
        'practice': 'Choose one news article about an environmental issue this week; '
                        'read it, then compare its narrative to the '
                        'warning‑rejection‑consequence pattern in Al‑ʿAraf, and write a '
                        'brief reflection on how you can act responsibly.',
        'recap': [
                     'Al‑ʿAraf defines the “heights” where all souls will be gathered.',
                     'Adam’s covenant obliges every descendant to recognise God.',
                     'Prophetic stories show a consistent cycle of warning and outcome.',
                     'Verse 7:204 links listening to the Qur’an with mercy and '
                         'accountability.',
                     'Applying the pattern today prevents the myth of historical '
                         'exemption.',
                 ],
        'check': [
                     [
                         'What covenant is mentioned in verse 7:172, and why is it '
                             'significant?',
                         'It is the primordial pledge where every soul acknowledges '
                             'the Creator, establishing universal moral responsibility.',
                     ],
                     [
                         'How does the story of Musa and Pharaoh illustrate the theme '
                             'of accountability?',
                         'Musa presents clear signs; Pharaoh’s hardened heart shows '
                             'that accountability is measured by response to evident '
                             'truth.',
                     ],
                     [
                         'According to the lesson, what does the imperative ‘listen’ '
                             'in 7:204 imply for a believer’s daily life?',
                         'It commands active engagement with the Qur’an, turning '
                             'hearing into ethical action and seeking mercy.',
                     ],
                 ],
        'key_terms': [
                         [
                             'Covenant (Mithaq)',
                             'The primordial agreement between God and all human '
                                 'souls to recognize Him.',
                         ],
                         [
                             'Heights (Al‑ʿAraf)',
                             'The elevated plain between Paradise and Hell where '
                                 'peoples gather on Judgment Day.',
                         ],
                         [
                             'Accountability (Mas’uliyyah)',
                             'The state of being answerable to God for one’s beliefs '
                                 'and deeds.',
                         ],
                         [
                             'Divine Names (Asma’ al‑Husna)',
                             'The ninety‑nine attributes of God, highlighted in verse '
                                 '7:180.',
                         ],
                         [
                             'Prophetic Narrative',
                             'A Qur’anic story of a messenger that serves as a moral '
                                 'exemplar for believers.',
                         ],
                     ],
        'sources': [
                       {
                           'citation': "Qur'an 7:204",
                           'kind': 'quran',
                           'grade': 'quran',
                           'url': '',
                           'note': 'Supports the link between listening and mercy.',
                       },
                       {
                           'citation': "Qur'an 7:172",
                           'kind': 'quran',
                           'grade': 'quran',
                           'url': '',
                           'note': 'Establishes the universal covenant.',
                       },
                       {
                           'citation': 'Sahih al‑Bukhari, Kitab al‑Wahy 5463',
                           'kind': 'hadith',
                           'grade': 'sahih',
                           'url': '',
                           'note': 'Shows reward for acting on Qur’an.',
                       },
                   ],
        'quiz': [
                    {
                        'text': 'Which verse states the purpose of the Qur’an as a '
                                    'warning and reminder?',
                        'options': [
                                       '7:1',
                                       '7:204',
                                       '7:180',
                                       '7:172',
                                   ],
                        'correct_index': 0,
                        'explanation': '7:1 opens the surah with the Qur’an’s '
                                           'purpose; the other verses address different '
                                           'themes.',
                        'section': 'Divine Purpose and the Heights',
                        'difficulty': 'easy',
                    },
                    {
                        'text': 'What is the primary consequence for those who reject '
                                    'the messenger in Al‑ʿAraf?',
                        'options': [
                                       'Divine forgiveness',
                                       'Material wealth',
                                       'Punishment',
                                       'Immediate salvation',
                                   ],
                        'correct_index': 2,
                        'explanation': 'Rejection consistently leads to divine '
                                           'punishment; forgiveness follows repentance, '
                                           'not rejection.',
                        'section': 'Evidence of Guidance and Accountability',
                        'difficulty': 'easy',
                    },
                    {
                        'text': 'How does verse 7:204 connect listening to the Qur’an '
                                    'with a specific outcome?',
                        'options': [
                                       'It promises wealth',
                                       'It promises mercy',
                                       'It promises power',
                                       'It promises fame',
                                   ],
                        'correct_index': 1,
                        'explanation': 'The verse explicitly links listening with '
                                           'receiving mercy; the other options are not '
                                           'mentioned.',
                        'section': 'Evidence of Guidance and Accountability',
                        'difficulty': 'medium',
                    },
                    {
                        'text': 'Which prophetic story in Al‑ʿAraf ends with the '
                                    'destruction of an entire people due to moral '
                                    'corruption?',
                        'options': [
                                       'Nuh',
                                       'Hud',
                                       'Lut',
                                       'Shuʿayb',
                                   ],
                        'correct_index': 2,
                        'explanation': 'Lut’s people are destroyed for sexual '
                                           'immorality; Nuh’s flood, Hud’s people, and '
                                           'Shuʿayb’s punishment differ.',
                        'section': 'Guidance Through Prophetic Narratives',
                        'difficulty': 'medium',
                    },
                    {
                        'text': 'What lesson can be drawn from Musa’s confrontation '
                                    'with Pharaoh regarding signs and hardening of '
                                    'hearts?',
                        'options': [
                                       'Signs always change hearts',
                                       'Hardness is inevitable',
                                       'Signs are useless',
                                       'Hardness can be overcome by sincere belief',
                                   ],
                        'correct_index': 3,
                        'explanation': 'The Qur’an shows that sincere belief can '
                                           'soften hearts; hardening occurs only when '
                                           'rejection persists.',
                        'section': 'Guidance Through Prophetic Narratives',
                        'difficulty': 'hard',
                    },
                    {
                        'text': 'Which source confirms that acting on the Qur’an '
                                    'brings a reward equal to a mountain’s weight?',
                        'options': [
                                       'Sahih al‑Bukhari',
                                       'Sahih Muslim',
                                       'Musnad Ahmad',
                                       'Jami’ al‑Tirmidhi',
                                   ],
                        'correct_index': 0,
                        'explanation': 'The hadith is recorded in Sahih al‑Bukhari; '
                                           'other collections do not contain this exact '
                                           'wording.',
                        'section': 'Contemporary Implications of Accountability',
                        'difficulty': 'hard',
                    },
                ],
    },

}

# END
