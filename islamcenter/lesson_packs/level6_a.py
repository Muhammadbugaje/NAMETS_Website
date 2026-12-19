"""Level 6 lesson packs, part A (lessons 1-12).

Civilisation: scholarship, art, West Africa, and Muslims today.
Each pack is written for its own lesson; the opening, the beats, the
misconception, the practice, the self-check and the quiz are all specific
to the topic.
"""

PACKS = {

    'Arabia before Islam': {
        'one_line': 'The tribal, commercial and religious world into which the '
                        'Prophet ﷺ was born, and what the Qur’an accepted or rejected in '
                        'it.',
        'objectives': [
                          'Describe the political economy of pre-Islamic Arabia: '
                              'tribe, caravan, fair and sacred month.',
                          'Map the main religious communities of the peninsula and '
                              'where each was strongest.',
                          'Explain the Qur’an’s moral critique of jahiliyyah and name '
                              'the abuses it targets.',
                          'Distinguish what the Prophet ﷺ abolished from what he '
                              'retained and re-founded.',
                      ],
        'hook': 'A Makkan poet could hold a whole tribe in his memory: its ancestors, '
                    'its battles, its generosity, its enemies. In that world a man was '
                    'his lineage, and a killing demanded a killing. Then a man stood on a '
                    'hill and called people to a loyalty that cut across every clan. The '
                    'first thing the new message had to do was not teach Arabs to pray, '
                    'but teach them who they were.',
        'beats': [
                     [
                         'A land without a state',
                         'Arabia in the sixth century was not a country. It was a '
                             'patchwork of oases, caravan towns and pastoral tribes, with '
                             'no central state and no common law. The great powers sat on '
                             'its edges: Byzantium to the north-west, Sasanian Persia to '
                             'the north-east, and the Christian kingdom of Aksum across '
                             'the Red Sea. Between them, Arab caravans carried Yemeni '
                             'frankincense and Indian spices north to Gaza and Damascus. '
                             "Towns such as Makkah, Yathrib, Ta'if and Najran lived by "
                             'that trade, by dates and by pilgrimage.\n'
                             '\n'
                             "Tribal identity was the political system. A person's safety "
                             'depended on the clan that would avenge him; to be cut off '
                             'from the tribe was to be exposed. The tribe demanded '
                             'loyalty, provided protection and settled disputes by '
                             'retaliation or by arbitration. Poetry was its public '
                             'record: the qasida preserved genealogy, praised generosity, '
                             "mocked enemies and fixed a tribe's honour in memory. Fairs "
                             "such as Ukaz, near Ta'if, drew traders and poets from "
                             'across the peninsula.\n'
                             '\n'
                             "Four months were held sacred — Dhul-Qa'dah, Dhul-Hijjah, "
                             'Muharram and Rajab — and the Haram of Makkah was a further '
                             'asylum. These were real institutions: they made trade and '
                             'pilgrimage possible in a land where the raid was a normal '
                             "form of economy. The Qur'an assumes this world when it "
                             'speaks of the sacred month and the sacred House.',
                     ],
                     [
                         'The religions of the peninsula',
                         'The peninsula was religiously plural. Most Arabs were '
                             'idolaters, but not in a simple sense: they acknowledged '
                             'Allah as creator and sustainer while associating partners '
                             'with Him in worship (29:61-63). Local shrines housed stone '
                             "or wooden images — Hubal in the Kaaba, al-Lat at Ta'if, "
                             'al-Uzza at Nakhlah, Manat at Qudayd — and each tribe had '
                             'its own cult. Later sources say the Kaaba held hundreds of '
                             "idols; the figure of 360 comes from Ibn al-Kalbi's *Kitab "
                             'al-Asnam*, a second/eighth-century compilation, and should '
                             "be treated as a report rather than a Qur'anic datum.\n"
                             '\n'
                             'Monotheists existed. The hanifs rejected idolatry without '
                             'joining Judaism or Christianity; Zayd ibn Amr ibn Nufayl is '
                             'the best known, and Waraqa ibn Nawfal and Ubaydullah ibn '
                             'Jahsh are often grouped with them. Judaism was established '
                             'in Yathrib (the tribes of Banu Nadir, Banu Qurayza and Banu '
                             'Qaynuqa), Khaybar, Fadak and Tayma. Christianity was '
                             'strongest in Najran, among the Ghassanids on the Byzantine '
                             'frontier and in Hira under Persian influence. '
                             'Zoroastrianism followed Sasanian power into eastern Arabia '
                             'and Bahrayn.\n'
                             '\n'
                             'Yemen had its own history: Himyarite kings adopted Judaism '
                             'in the early sixth century, and the massacre of Christians '
                             'at Najran around 523 is the event behind Surah al-Buruj. '
                             'Aksum invaded in 525, and the Abyssinian governor Abraha '
                             'ruled until the Persian conquest of the 570s. Religion in '
                             'Arabia was therefore never a private matter; it was tied to '
                             'empire, trade and tribal honour.',
                     ],
                     [
                         'The moral order the Qur’an indicts',
                         "The Qur'an's critique of jahiliyyah is moral, not racial. "
                             'It does not say that pre-Islamic Arabs knew nothing; it '
                             'says that they had lost the guidance that makes knowledge '
                             'bear fruit. The sharpest verses concern power and money. '
                             'Female infants were buried alive for fear of poverty or '
                             "shame: 'When one of them is given the news of a female, his "
                             'face darkens... he hides from the people because of the '
                             "evil of what he has been given' (16:58-59; 43:17; 81:8-9). "
                             'Women were often treated as property to be inherited, and '
                             'widows could be constrained.\n'
                             '\n'
                             'The weak had no advocate. Slaves, clients and the poor '
                             'depended on a patron; usury could turn a debt into bondage; '
                             "orphans' property was easy prey. The Qur'an names these "
                             "abuses directly: 'You do not honour the orphan, and you do "
                             'not urge one another to feed the poor, and you consume '
                             "inheritance greedily' (89:17-20). Tribal loyalty made "
                             "justice selective: the same act was heroic in one's own "
                             'clan and criminal in another.\n'
                             '\n'
                             'The critique is not that every custom was evil. It is that '
                             'the system had no transcendent check. Honour, ancestry and '
                             'retaliation were the only scales, and they could always be '
                             'bent toward the powerful. The new message supplied a '
                             'different scale: taqwa, and a law that applied to the noble '
                             'and the slave alike.',
                     ],
                     [
                         'What was good, and what the Prophet came to complete',
                         'Arabia also produced virtues the Prophet ﷺ did not abolish. '
                             "Generosity (*karam*) was a public virtue: a man's honour "
                             'depended on feeding guests and giving away wealth. '
                             'Hospitality, courage, loyalty to a covenant and eloquence '
                             "were admired and often praised in the Qur'an and the "
                             "Sunnah. The Prophet ﷺ said: 'I was sent to perfect the "
                             "noble traits of character' (al-Adab al-Mufrad, sahih). That "
                             'sentence is a programme: completion, not demolition.\n'
                             '\n'
                             'The pre-Islamic Arabs kept some of the most important '
                             'institutions. The sacred months, the pilgrimage to the '
                             'House, the veneration of the Haram and the custom of '
                             'circumambulation were given new meaning rather than '
                             'replaced. The hilf al-fudul, a pact formed in Makkah to '
                             'restore property to the wronged, was remembered with '
                             'approval by the Prophet ﷺ, who said that if he were invited '
                             'to such a pact after Islam he would answer.\n'
                             '\n'
                             "The Qur'an itself uses the memory of enmity to describe "
                             "what the new bond achieved: 'Remember the favour of Allah "
                             'upon you — when you were enemies and He brought your hearts '
                             "together and you became, by His favour, brothers' (3:103). "
                             'The point is not that the Arabs were uniquely wicked. Every '
                             'society without revelation drifts toward the same '
                             'loyalties. The point is that the bond of faith could do '
                             'what blood could not.',
                     ],
                 ],
        'text': [
                    'وَٱعۡتَصِمُواْ بِحَبۡلِ ٱللَّهِ جَمِيعٗا وَلَا تَفَرَّقُواْۚ '
                        'وَٱذۡكُرُواْ نِعۡمَتَ ٱللَّهِ عَلَيۡكُمۡ إِذۡ كُنتُمۡ أَعۡدَآءٗ '
                        'فَأَلَّفَ بَيۡنَ قُلُوبِكُمۡ فَأَصۡبَحۡتُم بِنِعۡمَتِهِۦٓ '
                        'إِخۡوَٰنٗا وَكُنتُمۡ عَلَىٰ شَفَا حُفۡرَةٖ مِّنَ ٱلنَّارِ '
                        'فَأَنقَذَكُم مِّنۡهَاۗ كَذَٰلِكَ يُبَيِّنُ ٱللَّهُ لَكُمۡ '
                        'ءَايَٰتِهِۦ لَعَلَّكُمۡ تَهۡتَدُونَ',
                    'And hold firmly to the rope of Allah all together and do not '
                        'become divided. And remember the favor of Allah upon you - when '
                        'you were enemies and He brought your hearts together and you '
                        'became, by His favor, brothers. And you were on the edge of a '
                        'pit of the Fire, and He saved you from it. Thus does Allah make '
                        'clear to you His verses that you may be guided',
                    '3:103',
                    'The verse is addressed to the community, but its first clause '
                        'describes the jahiliyyah accurately: a society of retaliatory '
                        'feuds that only a new bond could hold together.',
                ],
        'hadith': [
                      'I was sent to perfect the noble traits of character.',
                      'al-Adab al-Mufrad (Sahih al-Bukhari’s collection), chapter on '
                          'good character',
                      'H — sahih',
                  ],
        'turn': 'Take a sheet of paper and draw two columns. In the first, list what '
                    "the Qur'an explicitly condemns in the pre-Islamic order: "
                    'infanticide, usury, orphan property, tribal boasting, exploitation '
                    'of the weak. In the second, list what the Prophet ﷺ kept and '
                    're-founded: the pilgrimage, the sacred months, the Haram, the poetry '
                    'of the language, the pact of the virtuous. Then write one sentence '
                    'about which column your own society needs more. That is the '
                    'beginning of historical thinking: not nostalgia and not contempt, '
                    'but discernment.',
        'slip': '**“Jahiliyyah means the Arabs were stupid.”** The word is from '
                    "*jahl*, but in the Qur'an it names a moral and religious condition, "
                    'not a lack of intelligence. The same society produced precise '
                    'poetry, complex trade contracts and skilled diplomacy. What it '
                    "lacked, in the Qur'an's view, was guidance: 'Do they then seek the "
                    "judgement of jahiliyyah?' (5:50). The Prophet ﷺ praised noble Arab "
                    'traits and said he was sent to complete them. Calling the age '
                    'ignorant of God is accurate; calling its people unintelligent is '
                    'not.',
        'practice': 'Choose one pre-Islamic custom the Prophet ﷺ retained and one he '
                        'abolished. Write five lines on why the first could be re-founded '
                        'and the second could not. Bring it to your study circle.',
        'recap': [
                     'Arabia was a stateless world of tribes, oases and caravan '
                         'routes between Byzantium, Persia and Aksum.',
                     'The sacred months and the Haram made trade and pilgrimage '
                         'possible by suspending the feud.',
                     'Idolatry, hanifism, Judaism, Christianity and Zoroastrianism '
                         'all had a place in the peninsula.',
                     'The Qur’an indicts specific injustices, not every Arab custom.',
                     'The Prophet ﷺ came to complete noble traits, not to erase a '
                         'people’s past.',
                 ],
        'check': [
                     [
                         'What did the sacred months actually do for trade and '
                             'pilgrimage?',
                         'They suspended raiding across the peninsula, making the '
                             'caravans and the fairs at Ukaz possible; the Haram of '
                             'Makkah added a local asylum where bloodshed was forbidden.',
                     ],
                     [
                         'Name three religious communities in Arabia before Islam and '
                             'where each was strongest.',
                         'Idolaters in Makkah and Ta’if; Jews in Yathrib, Khaybar and '
                             'Tayma; Christians in Najran, the Ghassanid frontier and '
                             'Hira; Zoroastrians in eastern Arabia and Bahrayn; hanifs '
                             'scattered among the tribes.',
                     ],
                     [
                         'Why does the Qur’an criticise jahiliyyah without condemning '
                             'every Arab custom?',
                         'It targets the moral order — infanticide, usury, '
                             'exploitation of orphans and women, tribal partiality — '
                             'while the Prophet ﷺ came to complete noble traits. Many '
                             'institutions were retained and given new meaning.',
                     ],
                 ],
        'key_terms': [
                         [
                             'jahiliyyah',
                             'The pre-Islamic order, literally the age of ignorance; '
                                 'the Qur’an uses it for a society that had lost '
                                 'prophetic guidance, not for a lack of general '
                                 'knowledge.',
                         ],
                         [
                             'hanif',
                             'A pre-Islamic monotheist who rejected idolatry and '
                                 'claimed the religion of Ibrahim without joining Judaism '
                                 'or Christianity.',
                         ],
                         [
                             'haram',
                             'A sacred precinct in which bloodshed, hunting and '
                                 'cutting vegetation were forbidden, the most famous '
                                 'being the Haram of Makkah.',
                         ],
                         [
                             'ashhur al-hurum',
                             'The four sacred months — Dhul-Qa’dah, Dhul-Hijjah, '
                                 'Muharram and Rajab — in which fighting was '
                                 'traditionally suspended.',
                         ],
                         [
                             'qasida',
                             'The formal Arabic ode, the chief literary form in which '
                                 'tribes preserved genealogy, praise and satire.',
                         ],
                         [
                             'hilf al-fudul',
                             'A late sixth-century Makkan pact to return property to '
                                 'the wronged, later cited with approval by the Prophet '
                                 'ﷺ.',
                         ],
                     ],
        'sources': [
                       {
                           'citation': 'Qur’an 3:103',
                           'kind': 'quran',
                           'grade': 'quran',
                           'url': '',
                           'note': 'Enmity replaced by brotherhood through the new '
                                       'bond.',
                       },
                       {
                           'citation': 'Qur’an 16:58-59',
                           'kind': 'quran',
                           'grade': 'quran',
                           'url': '',
                           'note': 'The indictment of female infanticide.',
                       },
                       {
                           'citation': 'al-Adab al-Mufrad, chapter on good character',
                           'kind': 'hadith',
                           'grade': 'sahih',
                           'url': '',
                           'note': 'The Prophet’s mission to complete noble traits.',
                       },
                       {
                           'citation': 'Ibn Ishaq, *Sirat Rasul Allah*, as edited by '
                                           'Ibn Hisham',
                           'kind': 'book',
                           'grade': 'scholarly',
                           'url': '',
                           'note': 'The fullest early narrative of the tribal and '
                                       'religious landscape; compiled in the second '
                                       'century AH.',
                       },
                       {
                           'citation': 'Ibn al-Kalbi, *Kitab al-Asnam*',
                           'kind': 'book',
                           'grade': 'disputed',
                           'url': '',
                           'note': 'A late source for the idols of the Kaaba; useful '
                                       'where it agrees with earlier material.',
                       },
                   ],
        'quiz': [
                    {
                        'text': 'Which two seasons does Surah 106 name for the '
                                    'Quraysh caravans?',
                        'options': [
                                       'Winter and summer',
                                       'Spring and autumn',
                                       'Ramadan and Rajab',
                                       'Harvest and flood',
                                   ],
                        'correct_index': 0,
                        'explanation': '106:2 speaks of the journey of winter and '
                                           'summer — south to Yemen and north to Syria.',
                        'section': 'A land without a state',
                        'difficulty': 'easy',
                    },
                    {
                        'text': 'Which four months were the sacred months?',
                        'options': [
                                       'Rajab, Sha’ban, Ramadan, Shawwal',
                                       'Dhul-Qa’dah, Dhul-Hijjah, Muharram, Rajab',
                                       'Muharram, Safar, Rabi’ al-Awwal, Rabi’ al-Thani',
                                       'Ramadan, Shawwal, Dhul-Qa’dah, Dhul-Hijjah',
                                   ],
                        'correct_index': 1,
                        'explanation': 'The four sacred months were Dhul-Qa’dah, '
                                           'Dhul-Hijjah, Muharram and Rajab; fighting was '
                                           'suspended in them.',
                        'section': 'A land without a state',
                        'difficulty': 'easy',
                    },
                    {
                        'text': 'Why does the Qur’an call the pre-Islamic order '
                                    'jahiliyyah rather than simply describing it as '
                                    'ignorant?',
                        'options': [
                                       'Because it lacked writing',
                                       'Because it had lost prophetic guidance and '
                                           'judged by tribal honour',
                                       'Because all its poetry was false',
                                       'Because it had no trade',
                                   ],
                        'correct_index': 1,
                        'explanation': 'Jahiliyyah in the Qur’an is a moral and '
                                           'religious condition — the absence of guidance '
                                           '— not a verdict on intelligence or skill.',
                        'section': 'The moral order the Qur’an indicts',
                        'difficulty': 'medium',
                    },
                    {
                        'text': 'What was the role of the hanifs?',
                        'options': [
                                       'They were Christian monks',
                                       'They rejected idolatry and claimed the way of '
                                           'Ibrahim without joining Judaism or '
                                           'Christianity',
                                       'They were Zoroastrian priests',
                                       'They were the keepers of the Kaaba',
                                   ],
                        'correct_index': 1,
                        'explanation': 'The hanifs were monotheists who rejected the '
                                           'idols and looked back to Ibrahim; Zayd ibn '
                                           'Amr is the best-known example.',
                        'section': 'The religions of the peninsula',
                        'difficulty': 'medium',
                    },
                    {
                        'text': 'A speaker says: “Pre-Islamic Arabia was completely '
                                    'evil, so nothing from it survived into Islam.” Which '
                                    'correction is most accurate?',
                        'options': [
                                       'The Prophet abolished every custom',
                                       'The Qur’an critiques specific injustices '
                                           'while retaining and re-founding institutions '
                                           'such as the pilgrimage, the sacred months and '
                                           'the Haram',
                                       'Islam borrowed its rituals from the Arabs '
                                           'without change',
                                       'Only poetry survived',
                                   ],
                        'correct_index': 1,
                        'explanation': 'The Prophet ﷺ said he was sent to complete '
                                           'noble traits; the pilgrimage and the '
                                           'sanctuary were re-founded, not invented from '
                                           'nothing.',
                        'section': 'What was good, and what the Prophet came to '
                                       'complete',
                        'difficulty': 'hard',
                    },
                    {
                        'text': 'A student quotes “the Kaaba held 360 idols” as if it '
                                    'were a Qur’anic statement. What is the best '
                                    'correction?',
                        'options': [
                                       'The Qur’an says 360 idols',
                                       'The figure comes from later compilations such '
                                           'as Ibn al-Kalbi’s *Kitab al-Asnam* and should '
                                           'be labelled a report',
                                       'The Kaaba held no idols',
                                       'The figure is from Sahih al-Bukhari',
                                   ],
                        'correct_index': 1,
                        'explanation': 'The Qur’an condemns the idols but does not '
                                           'give the number; the 360 figure is a later '
                                           'report and should be graded accordingly.',
                        'section': 'The religions of the peninsula',
                        'difficulty': 'hard',
                    },
                ],
    },

    'Makkah and the Kaaba': {
        'one_line': 'How a barren valley, a well and a cube of stone became the '
                        'commercial and religious capital of Arabia.',
        'objectives': [
                          'Explain the Qur’anic account of the House’s foundation by '
                              'Ibrahim and Isma’il.',
                          'Trace the offices of Quraysh from Qusayy to Abd al-Muttalib.',
                          'Show how the Haram and the sacred months shaped the '
                              'caravan economy.',
                          'Assess how the idols entered the sanctuary and how the '
                              'Prophet ﷺ restored it.',
                      ],
        'hook': 'A building with no roof, in a valley with no river, made a town of '
                    'traders into the meeting point of Arabia. The Kaaba was not valuable '
                    'for its stone. It was valuable because everyone agreed that inside '
                    'its precinct the feud stopped. That agreement — not the masonry — '
                    'built Makkah.',
        'beats': [
                     [
                         'A valley with one resource',
                         "The Qur'an calls Makkah a barren valley (14:37) and 'the "
                             "mother of cities' (6:92; 42:7). Its water came from Zamzam, "
                             'the well beside the Kaaba, and its food from outside. '
                             "Ibrahim is presented as the one who settled Isma'il's "
                             'descendants there and prayed for provision (14:37); with '
                             "Isma'il he raised the foundations of the House and asked "
                             'Allah to accept it (2:127), and the two prayed for a '
                             'submissive community and for a messenger to rise among '
                             "their descendants (2:128-129). The Qur'an calls the House "
                             "'the first house established for mankind' and 'a blessing "
                             "and guidance for all the worlds' (3:96), and it commands "
                             'the purification of the House for those who circle it, stay '
                             'in it, bow and prostrate (2:125), a command first given '
                             'when Allah showed Ibrahim the place of the House (22:26).\n'
                             '\n'
                             "The valley's sacred status is older than Islam. The Haram, "
                             "literally 'the forbidden zone', was a defined precinct in "
                             'which hunting, cutting trees and shedding blood were '
                             'forbidden; the pilgrim came in safety and the trader could '
                             'not be attacked inside it. Even in open war the sanctity '
                             'could hold: at Hudaybiyya Allah restrained the hands of '
                             "both sides 'in the valley of Makkah' (48:24). The "
                             'custodianship of the House brought prestige and income: '
                             'pilgrims needed water, food, guides and security. That is '
                             'why control of the Kaaba was never only a religious '
                             'question.',
                     ],
                     [
                         'Qusayy and the making of Quraysh',
                         'Qusayy ibn Kilab, a chief of the fifth century CE, is '
                             'remembered as the man who gathered the scattered clans of '
                             "Quraysh into Makkah and took the House's offices into his "
                             'family; before him, the reports say, custody was held by '
                             "the tribe of Khuza'a [T]. The later sources list the "
                             'offices: *hijaba* (custody of the Kaaba and its keys), '
                             '*siqaya* (supplying water to pilgrims), *rifada* (feeding '
                             'them), and the *dar al-nadwa*, the council house where '
                             'Quraysh met, declared war and arranged marriages. Whether '
                             'Qusayy did all this in one lifetime is debated; the offices '
                             'were certainly hereditary among his descendants.\n'
                             '\n'
                             'From Qusayy descended Abd Manaf, then Hashim, then Abd '
                             "al-Muttalib, the Prophet's grandfather. Hashim and his "
                             'brother al-Muttalib developed the caravan trade to Syria '
                             'and Yemen; Abd al-Muttalib is credited with rediscovering '
                             'Zamzam, which had silted up, and with the vow that nearly '
                             'cost him his son Abd Allah [T]. By the sixth century '
                             'Quraysh had become a confederation of clans, Banu Hashim, '
                             'Banu Umayya, Banu Makhzum, Banu Zuhra, Banu Taym, Banu Adi '
                             'and others, each with its own chief and its own claim on '
                             "the House. The Prophet's ﷺ clan was Banu Hashim; his future "
                             'opponents came mostly from Banu Makhzum and Banu Umayya.',
                     ],
                     [
                         'The caravans and the sacred months',
                         'Surah Quraysh names the two journeys that made the town '
                             "rich: 'the journey of winter and summer' (106:2), south to "
                             'Yemen for spices, incense and leather, north to Syria and '
                             'Gaza for oil, grain, cloth and coin. The caravans could be '
                             'enormous; the reports speak of a thousand camels or more '
                             '[T]. Quraysh did not only carry goods. They carried credit, '
                             'contracts and safe conduct, and the Haram gave their '
                             'merchants a reputation for neutrality that other tribes did '
                             "not have. The word *ilaf* in the surah's opening (106:1) is "
                             'read by many exegetes as those very pacts of safe passage '
                             '[T].\n'
                             '\n'
                             'The annual pilgrimage was the other engine. In the sacred '
                             "months, Dhul-Qa'dah, Dhul-Hijjah, Muharram and Rajab, "
                             'fighting was suspended, and the fairs of Ukaz, Majanna and '
                             'Dhul-Majaz filled the calendar. Three of the months ran '
                             'consecutively around the hajj season; Rajab stood alone, '
                             'letting caravans travel under the same truce at another '
                             'time of year. A pilgrim came to Makkah for the rites, but '
                             'he also came to trade, to recite poetry, to settle a debt '
                             "and to find a wife. The Qur'an's command to 'serve the Lord "
                             'of this House, who has fed them against hunger and made '
                             "them safe from fear' (106:3-4) is a summary of that "
                             'economy: security produced prosperity, and prosperity '
                             'produced the obligation of gratitude.',
                     ],
                     [
                         'From monotheism to a house of idols',
                         "The Qur'an presents the House as Ibrahim's monotheistic "
                             'foundation, but the sources describe a long accretion. The '
                             "tradition names Amr ibn Luhayy of Khuza'a, a chief of the "
                             'third century CE, as the man who brought the first idols '
                             'from Syria, Hubal above all, and set them around the Kaaba '
                             '[T]. By the sixth century the sanctuary held images of many '
                             'tribal gods, said to number about three hundred and sixty '
                             'at the conquest [T], and the three goddesses al-Lat, '
                             "al-Uzza and Manat were worshipped at Ta'if, Nakhlah and "
                             "Qudayd. The Qur'an rejects them as 'nothing but names you "
                             "have named' (53:23), and it mocks the idea that Allah "
                             'should have daughters while the Arabs preferred sons and '
                             'buried infant daughters alive (53:19-21; 16:57-59).\n'
                             '\n'
                             "The idols did not replace the Haram's function; they "
                             'multiplied its clients. Each tribe could bring its god and '
                             'share the prestige of the House, so the sanctuary worked as '
                             'a political clearing house where alliances were displayed '
                             "and disputes cooled. That is why the Prophet's ﷺ message "
                             'was a political earthquake as well as a theological one: if '
                             'there is one God, then the tribal gods are nothing, and the '
                             'men who profit from them lose their standing. When he '
                             'entered Makkah in 8 AH he cleansed the House, and the '
                             "Qur'an's word for it was simple: 'Truth has come and "
                             "falsehood has vanished' (17:81).",
                     ],
                 ],
        'text': [
                    'وَإِذۡ جَعَلۡنَا ٱلۡبَيۡتَ مَثَابَةٗ لِّلنَّاسِ وَأَمۡنٗا '
                        'وَٱتَّخِذُواْ مِن مَّقَامِ إِبۡرَٰهِـۧمَ مُصَلّٗىۖ وَعَهِدۡنَآ '
                        'إِلَىٰٓ إِبۡرَٰهِـۧمَ وَإِسۡمَٰعِيلَ أَن طَهِّرَا بَيۡتِيَ '
                        'لِلطَّآئِفِينَ وَٱلۡعَٰكِفِينَ وَٱلرُّكَّعِ ٱلسُّجُودِ',
                    'And [mention] when We made the House a place of return for the '
                        'people and [a place of] security. And take, [O believers], from '
                        'the standing place of Abraham a place of prayer. And We charged '
                        'Abraham and Ishmael, [saying], "Purify My House for those who '
                        'perform Tawaf and those who are staying [there] for worship and '
                        'those who bow and prostrate [in prayer]',
                    '2:125',
                    'The House is called a place of return and security before it is '
                        "called a place of worship; the Qur'an makes the social function "
                        "part of the sanctuary's purpose.",
                ],
        'hadith': [
                      'Allah made Makkah a sanctuary on the day He created the '
                          'heavens and the earth; it is sacred until the Day of '
                          'Resurrection. No one who believes in Allah and the Last Day '
                          'may shed blood in it or cut a tree.',
                      'Sahih al-Bukhari, Book of Hajj (Kitab al-Hajj), on the '
                          'sanctity of Makkah',
                      'H — sahih',
                  ],
        'turn': 'Draw a map of the Haram from memory: the Kaaba, Zamzam, the Maqam '
                    "Ibrahim, Safa and Marwa, the hills of Abu Qubays and Qu'ayqi'an. "
                    'Then mark where the caravans camped and where the pilgrims entered. '
                    'The exercise is not art; it is to see that the sanctuary is a piece '
                    'of urban design, not only a shrine. Ask what the same design does '
                    'today for the millions who arrive each year, and whether the '
                    "security of the precinct still produces the gratitude the Qur'an "
                    'expects.',
        'slip': "**“The Kaaba was originally a pagan temple.”** The Qur'an and the "
                    "Prophet ﷺ place its foundation with Ibrahim and Isma'il as a house "
                    'of one God (2:125-127; 3:96). The idols were a later accretion, '
                    'introduced — according to the reports — by Amr ibn Luhayy and '
                    'multiplied by the tribes. The Prophet ﷺ did not consecrate a pagan '
                    'building; he restored what he regarded as its original purpose. The '
                    'distinction matters: it is the difference between a sanctuary that '
                    'was corrupted and one that was born corrupt.',
        'practice': 'Find a map of the Haram and trace the route of the Hajj: tawaf, '
                        "sa'i, Mina, Arafat, Muzdalifah. Mark the places named in this "
                        'chapter. Then write three lines on how the geography preaches '
                        'tawhid: one centre, many directions.',
        'recap': [
                     'Makkah is a barren valley whose life depended on Zamzam, the '
                         'Haram and the caravans.',
                     'The Qur’an presents the House as Ibrahim’s foundation for one '
                         'God.',
                     'Qusayy and his descendants turned the House’s offices into '
                         'political power.',
                     'The sacred months and the fairs made the pilgrimage an economic '
                         'engine.',
                     'The idols were a later accretion; the Prophet ﷺ cleansed the '
                         'House in 8 AH.',
                 ],
        'check': [
                     [
                         'Why does the Qur’an call the Kaaba a place of “return and '
                             'security” (2:125)?',
                         'Because the sanctuary’s function is social as well as '
                             'liturgical: people return to it and bloodshed is forbidden '
                             'there; the same verse names tawaf, retreat, bowing and '
                             'prostration.',
                     ],
                     [
                         'What did Qusayy’s descendants control, and why did it matter?',
                         'The hijaba, siqaya, rifada and the dar al-nadwa; control of '
                             'the House meant prestige, income from pilgrims and a voice '
                             'in war and peace.',
                     ],
                     [
                         'How does the Qur’an answer the goddesses of the pre-Islamic '
                             'Arabs?',
                         'In 53:19-23 they are names without authority; the angels '
                             'are not daughters of Allah, and intercession belongs to '
                             'Allah alone.',
                     ],
                 ],
        'key_terms': [
                         [
                             'haram',
                             'The sacred precinct of Makkah, in which bloodshed, '
                                 'hunting and the cutting of trees were forbidden.',
                         ],
                         [
                             'zamzam',
                             'The well beside the Kaaba, associated with Isma’il and '
                                 'with Abd al-Muttalib’s rediscovery of it.',
                         ],
                         [
                             'hijaba',
                             'The office of guarding the Kaaba and holding its keys, '
                                 'held by Quraysh and later by Banu Abd al-Dar.',
                         ],
                         [
                             'siqaya',
                             'The office of supplying water to the pilgrims of Makkah.',
                         ],
                         [
                             'rifada',
                             'The office of feeding the pilgrims, funded by the '
                                 'chiefs of Quraysh.',
                         ],
                         [
                             'dar al-nadwa',
                             'The council house of Quraysh, where war, peace and '
                                 'marriage alliances were decided.',
                         ],
                     ],
        'sources': [
                       {
                           'citation': 'Qur’an 2:125-129',
                           'kind': 'quran',
                           'grade': 'quran',
                           'url': '',
                           'note': 'Ibrahim and Isma’il raise the House and pray for '
                                       'the community.',
                       },
                       {
                           'citation': 'Qur’an 106',
                           'kind': 'quran',
                           'grade': 'quran',
                           'url': '',
                           'note': 'The winter and summer caravans and the security '
                                       'of the Haram.',
                       },
                       {
                           'citation': 'Qur’an 53:19-23',
                           'kind': 'quran',
                           'grade': 'quran',
                           'url': '',
                           'note': 'The rejection of al-Lat, al-Uzza and Manat.',
                       },
                       {
                           'citation': 'Sahih al-Bukhari, Book of Hajj',
                           'kind': 'hadith',
                           'grade': 'sahih',
                           'url': '',
                           'note': 'The sanctity of Makkah and its prohibition of '
                                       'bloodshed.',
                       },
                       {
                           'citation': 'Ibn Ishaq, *Sirat Rasul Allah*; al-Tabari, '
                                           '*Tarikh al-Rusul wa al-Muluk*',
                           'kind': 'book',
                           'grade': 'scholarly',
                           'url': '',
                           'note': 'Qusayy, the offices of Quraysh and the '
                                       'pre-Islamic pilgrimage.',
                       },
                   ],
        'quiz': [
                    {
                        'text': 'Who raised the foundations of the Kaaba with '
                                    'Ibrahim, according to the Qur’an?',
                        'options': [
                                       'Ishaq',
                                       'Isma’il',
                                       'Yusuf',
                                       'Harun',
                                   ],
                        'correct_index': 1,
                        'explanation': '2:127 names Ibrahim and Isma’il together as '
                                           'the builders of the House.',
                        'section': 'A valley with one resource',
                        'difficulty': 'easy',
                    },
                    {
                        'text': 'Which of these was the council house of Quraysh?',
                        'options': [
                                       'Dar al-nadwa',
                                       'Dar al-arqam',
                                       'Dar al-hijra',
                                       'Dar al-imara',
                                   ],
                        'correct_index': 0,
                        'explanation': 'The dar al-nadwa was the meeting house of '
                                           'Quraysh; dar al-arqam was the Prophet’s '
                                           'teaching house in Islam.',
                        'section': 'Qusayy and the making of Quraysh',
                        'difficulty': 'easy',
                    },
                    {
                        'text': 'Why did the sacred months help trade?',
                        'options': [
                                       'They lowered the price of camels',
                                       'They suspended raiding, making caravans and '
                                           'fairs possible',
                                       'They forbade all travel',
                                       'They gave Quraysh a monopoly on grain',
                                   ],
                        'correct_index': 1,
                        'explanation': 'The truce of the sacred months, reinforced by '
                                           'the Haram’s asylum, allowed merchants and '
                                           'pilgrims to travel and meet safely.',
                        'section': 'The caravans and the sacred months',
                        'difficulty': 'medium',
                    },
                    {
                        'text': 'What does 48:24-25 say about the valley of Makkah?',
                        'options': [
                                       'It was empty of people',
                                       'Allah restrained the hands of both sides there',
                                       'It was outside the sacred precinct',
                                       'It was given to the Jews',
                                   ],
                        'correct_index': 1,
                        'explanation': 'The verse says Allah withheld the hands of '
                                           'the Quraysh from the Muslims and the Muslims '
                                           'from them in the valley, after giving '
                                           'victory.',
                        'section': 'From monotheism to a house of idols',
                        'difficulty': 'medium',
                    },
                    {
                        'text': 'A merchant wants to set up a market inside the Haram '
                                    'and asks why the sanctuary matters commercially. '
                                    'Which answer is best?',
                        'options': [
                                       'The Haram guarantees cheap labour',
                                       'The Haram’s neutrality lowered the cost of '
                                           'trust: oaths, contracts and caravans met '
                                           'under a shared guarantee of safety',
                                       'The Haram forbids all trade',
                                       'The Haram was controlled by Byzantium',
                                   ],
                        'correct_index': 1,
                        'explanation': 'The precinct’s prohibition of violence '
                                           'created a neutral meeting place, which is '
                                           'exactly what long-distance trade needed.',
                        'section': 'The caravans and the sacred months',
                        'difficulty': 'hard',
                    },
                    {
                        'text': 'Which statement best describes Ibn al-Kalbi’s *Kitab '
                                    'al-Asnam* as a source for the idols?',
                        'options': [
                                       'It is a Qur’anic list of idols',
                                       'It is a second/eighth-century compilation of '
                                           'reports, useful but later than the events',
                                       'It is a book of pre-Islamic poetry',
                                       'It is a Byzantine chronicle',
                                   ],
                        'correct_index': 1,
                        'explanation': 'The book is a later compilation; where it '
                                           'lacks corroboration its details should be '
                                           'labelled reports rather than established '
                                           'fact.',
                        'section': 'From monotheism to a house of idols',
                        'difficulty': 'hard',
                    },
                ],
    },

    "The Prophet's early life": {
        'one_line': 'The orphan of Makkah from the Year of the Elephant to the '
                        'rebuilding of the Kaaba, and the Qur’an’s reading of that '
                        'biography.',
        'objectives': [
                          'Place the birth and childhood of the Prophet ﷺ in the '
                              'chronology of sixth-century Makkah.',
                          'Identify the family members and guardians who shaped his '
                              'early years.',
                          'Explain how the Qur’an uses the orphan experience as '
                              'evidence and as command.',
                          'Assess the Black Stone arbitration as a case study in his '
                              'reputation before prophethood.',
                      ],
        'hook': 'A boy is born in a town that has just survived an invasion. His '
                    'father is already dead. By six he has lost his mother, by eight his '
                    'grandfather. Before he is forty, the same town will call him al-Amin '
                    "— the trustworthy. The Qur'an will later point to that biography and "
                    'ask: did He not find you an orphan and give you shelter?',
        'beats': [
                     [
                         'The Year of the Elephant',
                         "The Qur'an's Surah al-Fil remembers an army with elephants "
                             'that came to destroy the House — the Kaaba — and was '
                             "destroyed by flocks of birds: 'Have you not seen how your "
                             'Lord dealt with the companions of the elephant? Did He not '
                             'make their plan go astray? And He sent against them birds '
                             "in flocks, striking them with stones of baked clay' "
                             '(105:1-5). The tradition identifies the commander as '
                             'Abraha, the Abyssinian governor of Yemen, who had built a '
                             'great cathedral at Sana and, by the reports, marched on '
                             "Makkah to break the sanctuary's prestige and divert Arab "
                             'pilgrimage to his own church [T]. The year is given as c. '
                             "570 CE, the 'Year of the Elephant' (*'am al-fil*), from "
                             'which the Arabs dated events. The story is preserved in Ibn '
                             "Ishaq and later histories; the Qur'an gives the event, not "
                             "the date or the commander's name.\n"
                             '\n'
                             'Surah Quraysh, which many early readers recited as its '
                             "pair, ties Makkah's whole prosperity to the security of "
                             "that House: 'for the security of Quraysh, their security in "
                             "the journeys of winter and summer' (106:1-2). The caravans "
                             'south to Yemen in winter and north to Syria in summer '
                             "depended on the sanctuary's prestige; the elephant army's "
                             'failure protected both.\n'
                             '\n'
                             'In that year, according to the reports, Muhammad ﷺ was born '
                             'in Makkah, in the clan of Banu Hashim, a branch of the '
                             'ruling tribe of Quraysh. His father Abd Allah ibn Abd '
                             'al-Muttalib had died before the birth, on a journey back '
                             'from Syria, leaving almost nothing behind [T]. His mother '
                             'Amina bint Wahb gave him to a foster mother, Halima '
                             "al-Sa'diyya of the Banu Sa'd, and he spent his early years "
                             "with the Bedouin, as the custom of the town's noble "
                             'families was: the desert air was held healthier, its Arabic '
                             'purer, and the child learned the hard life of the desert. '
                             'The reports of the opening of his chest and the washing of '
                             'his heart belong to this period; they are in the Sahih '
                             'collections and are accepted as authentic, though their '
                             'meaning is debated.',
                     ],
                     [
                         'Two graves and a grandfather’s house',
                         'Amina died at al-Abwa, on the road back from a visit to her '
                             "late husband's grave in Yathrib, when he was six [T]. The "
                             'boy was taken by his grandfather Abd al-Muttalib, by then '
                             'the senior chief of Quraysh and the guardian of Zamzam, the '
                             'sacred well whose rediscovery he directed [T]. When Abd '
                             'al-Muttalib died two years later, the eight-year-old passed '
                             'to his uncle Abu Talib, a man of modest means but high '
                             'standing, who protected him for the next four decades — '
                             'through the years of mockery, boycott and siege — though he '
                             "never joined his nephew's faith.\n"
                             '\n'
                             "The Qur'an reads this biography back to the Prophet ﷺ: 'Did "
                             'He not find you an orphan and give you shelter? And He '
                             'found you lost and guided you? And He found you poor and '
                             "made you rich?' (93:6-8). The surah does not say that "
                             'poverty is good; it says that the one who was sheltered is '
                             'now commanded to shelter. The next verses turn the memory '
                             "into a duty: 'So as for the orphan, do not oppress him; and "
                             "as for the petitioner, do not repel him' (93:9-10). Its "
                             'companion, Surah ash-Sharh, doubles the promise of relief: '
                             "'For indeed, with hardship comes ease; indeed, with "
                             "hardship comes ease' (94:5-6).\n"
                             '\n'
                             'At about twelve he travelled with Abu Talib to Busra, a '
                             'caravan town on the southern edge of Byzantine Syria. The '
                             'story of the monk Bahira, who recognised the boy by a sign, '
                             'is a favourite of the sirah but appears only in later '
                             "reports; it should be told as tradition, not as a Qur'anic "
                             'fact.',
                     ],
                     [
                         'Al-Amin, the pact, and Khadija',
                         'The sources agree on the reputation. Makkah called him '
                             'al-Amin, the trustworthy, and al-Sadiq, the truthful; he '
                             'was known for keeping deposits and for fair dealing. In his '
                             'twenties he traded for Khadija bint Khuwaylid, a widow and '
                             'a successful merchant who hired men to lead her caravans on '
                             'the Syria route, and at about twenty-five he married her. '
                             'She was, by the reports, around forty; she bore him '
                             'al-Qasim, Abdullah, Zaynab, Ruqayya, Umm Kulthum and '
                             'Fatima, and she would be the first person to believe in his '
                             'message. He took no other wife while she lived. The deaths '
                             'of his sons were later used against him by enemies who '
                             'called him *al-abtar*, the man cut off without posterity, '
                             "and Surah al-Kawthar turns the taunt back: 'your enemy is "
                             "the one cut off' (108:3) [T].\n"
                             '\n'
                             'Before the marriage, Makkah had produced the hilf al-fudul, '
                             'a pact among several clans to return stolen property to the '
                             'wronged and to protect the stranger, sworn in the house of '
                             "Abd Allah ibn Jud'an after a visiting merchant was cheated "
                             'of his goods [T]. The Prophet ﷺ attended it as a young man '
                             'and later said that if he were called to such a pact after '
                             'Islam he would answer. The detail matters: the pre-Islamic '
                             'world could produce real justice, and the Prophet ﷺ did not '
                             'pretend otherwise.\n'
                             '\n'
                             "Khadija's cousin Waraqa ibn Nawfal, a Christian who knew "
                             'the scriptures, would later recognise the angel of '
                             'revelation. At this stage, however, the future Prophet was '
                             'simply a trusted trader with an unusual reputation and a '
                             'marriage that gave him standing.',
                     ],
                     [
                         'The black stone and the rebuilding',
                         'When the Prophet ﷺ was about thirty-five — c. 605 CE — '
                             'Quraysh rebuilt the Kaaba after a flood had damaged it. The '
                             'old walls were low and roofless, and the reports say the '
                             'chiefs resolved to rebuild only with lawful earnings, so '
                             "the new structure covered less ground than Abraham's "
                             'foundations and left the area now called the Hijr outside '
                             'the wall [T]. The work went well until the clans had to '
                             'place the Black Stone (*al-hajar al-aswad*) in its eastern '
                             'corner. Each clan wanted the honour; the dispute threatened '
                             'to become a war, and the reports say weapons were already '
                             'being gathered [T]. They agreed that the next man to enter '
                             'the sanctuary would decide.\n'
                             '\n'
                             'The Prophet ﷺ entered, and they accepted him because he was '
                             'al-Amin. He spread his cloak, placed the stone on it, and '
                             'asked the clan chiefs to lift the cloth together; then he '
                             'set the stone in place with his own hands. The solution is '
                             'a small masterpiece of politics: every clan shared the '
                             'honour, and no one lost face. It worked because the town '
                             'already trusted the arbitrator more than it cared which '
                             'clan won.\n'
                             '\n'
                             'The episode is reported in the sirah and is widely '
                             'accepted. It shows the qualities the later message would '
                             'demand in full: trust, arbitration, the refusal to '
                             'humiliate an opponent. It also shows that the town already '
                             'knew what it had in him. When revelation came five years '
                             'later, the character was not new; the commission was.',
                     ],
                 ],
        'text': [
                    'أَلَمۡ يَجِدۡكَ يَتِيمٗا فَـَٔاوَىٰ',
                    'Did He not find you an orphan and give [you] refuge',
                    '93:6',
                    'The three verbs are past tense and personal: shelter, guidance, '
                        "sufficiency. The Prophet's own biography is the evidence the "
                        'surah cites. The wider passage runs from 93:6 to 93:8.',
                ],
        'hadith': [
                      'I and the one who cares for an orphan will be like this in '
                          'Paradise — and he gestured with his index and middle fingers.',
                      'Sahih al-Bukhari 5304',
                      'H — sahih',
                  ],
        'turn': 'Write the three verbs of 93:6-8 — found and sheltered, found and '
                    'guided, found and provided — and put beside each one a person or '
                    'event that did that for you. Then turn the page and write one thing '
                    'you can do this month for an orphan or a stranger in your community. '
                    "The surah's logic is that having been found, you become a finder. "
                    'That is not sentiment; it is the structure of the surah, which moves '
                    'from memory to command in two verses.',
        'slip': '**“The Prophet ﷺ was born into privilege.”** He was born into a '
                    'respected clan, but not into power or wealth. His father died before '
                    'his birth, his mother when he was six, his grandfather when he was '
                    "eight; the Qur'an calls him an orphan and poor (93:6-8). Abu Talib "
                    'protected him but was himself short of money. The privilege he had '
                    'was reputation, and he earned that. The mistake matters because it '
                    "turns the Prophet's ﷺ early life into a fairy tale instead of a "
                    'school of patience.',
        'practice': 'Read Surah al-Duha (93) aloud in Arabic and English. Mark the '
                        'three “found” verbs. Then choose one act of shelter — a meal, a '
                        'school fee, a visit — and do it this week without announcing it.',
        'recap': [
                     'The Prophet ﷺ was born c. 570 CE, the Year of the Elephant, in '
                         'Banu Hashim.',
                     'He lost his father before birth, his mother at six and his '
                         'grandfather at eight.',
                     'Abu Talib protected him; Khadija married him and became his '
                         'first believer.',
                     'The Qur’an reads his orphan years as evidence of care and a '
                         'command to care.',
                     'The Black Stone arbitration showed his reputation for trust '
                         'before revelation.',
                 ],
        'check': [
                     [
                         'What is the Year of the Elephant, and how confident can we '
                             'be of its date?',
                         'The tradition dates it c. 570 CE, the year of Abraha’s '
                             'expedition against Makkah; the Qur’an gives the event, '
                             'while the date and the commander’s name come from later '
                             'reports and are approximate.',
                     ],
                     [
                         'Why does Surah 93 address the Prophet as an orphan?',
                         'To remind him of Allah’s care and to ground the command to '
                             'care for orphans and petitioners; memory becomes duty.',
                     ],
                     [
                         'What does the Black Stone dispute reveal about the '
                             'Prophet’s standing before revelation?',
                         'His reputation for trust and arbitration was already '
                             'established; his solution let every clan share the honour '
                             'without humiliation.',
                     ],
                 ],
        'key_terms': [
                         [
                             '‘am al-fil',
                             'The Year of the Elephant, c. 570 CE, the traditional '
                                 'date of the Prophet’s birth.',
                         ],
                         [
                             'al-Amin',
                             '“The trustworthy”, the title Makkah gave the Prophet ﷺ '
                                 'before prophethood.',
                         ],
                         [
                             'hilf al-fudul',
                             'A Makkan pact of the late sixth century to restore '
                                 'property to the wronged and protect strangers.',
                         ],
                         [
                             'Bahira',
                             'The monk of Busra in the later sirah who is said to '
                                 'have recognised the young Prophet ﷺ; a tradition, not a '
                                 'Qur’anic report.',
                         ],
                         [
                             'sirah',
                             'The biographical literature on the Prophet ﷺ, earliest '
                                 'in Ibn Ishaq’s second-century AH compilation.',
                         ],
                     ],
        'sources': [
                       {
                           'citation': 'Qur’an 93:6-11',
                           'kind': 'quran',
                           'grade': 'quran',
                           'url': '',
                           'note': 'The orphan, the lost and the poor — memory turned '
                                       'into command.',
                       },
                       {
                           'citation': 'Qur’an 105',
                           'kind': 'quran',
                           'grade': 'quran',
                           'url': '',
                           'note': 'The Year of the Elephant.',
                       },
                       {
                           'citation': 'Sahih al-Bukhari 5304',
                           'kind': 'hadith',
                           'grade': 'sahih',
                           'url': '',
                           'note': 'The reward of caring for an orphan.',
                       },
                       {
                           'citation': 'Ibn Ishaq, *Sirat Rasul Allah*; Ibn Kathir, '
                                           '*al-Bidaya wa al-Nihaya*',
                           'kind': 'book',
                           'grade': 'scholarly',
                           'url': '',
                           'note': 'The birth, childhood, marriage and rebuilding of '
                                       'the Kaaba.',
                       },
                       {
                           'citation': 'Martin Lings, *Muhammad: His Life Based on '
                                           'the Earliest Sources*',
                           'kind': 'book',
                           'grade': 'scholarly',
                           'url': '',
                           'note': 'A modern narrative that follows the early sirah '
                                       'closely.',
                       },
                   ],
        'quiz': [
                    {
                        'text': 'In which year was the Prophet ﷺ born, according to '
                                    'the traditional dating?',
                        'options': [
                                       '570 CE',
                                       '610 CE',
                                       '622 CE',
                                       '632 CE',
                                   ],
                        'correct_index': 0,
                        'explanation': 'The tradition places the birth in the Year of '
                                           'the Elephant, c. 570 CE; 610 is the first '
                                           'revelation and 622 the Hijra.',
                        'section': 'The Year of the Elephant',
                        'difficulty': 'easy',
                    },
                    {
                        'text': 'Who cared for the Prophet ﷺ after the death of Abd '
                                    'al-Muttalib?',
                        'options': [
                                       'Abu Bakr',
                                       'Abu Talib',
                                       'Hamza',
                                       'Al-Abbas',
                                   ],
                        'correct_index': 1,
                        'explanation': 'After his grandfather died, the '
                                           'eight-year-old passed to his uncle Abu Talib, '
                                           'who protected him for decades.',
                        'section': 'Two graves and a grandfather’s house',
                        'difficulty': 'easy',
                    },
                    {
                        'text': 'Why does Surah 93 mention the orphan, the lost and '
                                    'the poor?',
                        'options': [
                                       'To list the Prophet’s weaknesses',
                                       'To recall Allah’s care and turn it into a '
                                           'command to care for others',
                                       'To describe the wealth of Quraysh',
                                       'To announce the Hijra',
                                   ],
                        'correct_index': 1,
                        'explanation': 'The surah moves from what Allah did for the '
                                           'Prophet ﷺ to what the Prophet ﷺ must do for '
                                           'the orphan and the petitioner.',
                        'section': 'Two graves and a grandfather’s house',
                        'difficulty': 'medium',
                    },
                    {
                        'text': 'What does the Black Stone episode show about the '
                                    'Prophet ﷺ?',
                        'options': [
                                       'He avoided all disputes',
                                       'His arbitration was trusted and his solution '
                                           'shared the honour among the clans',
                                       'He was already a military commander',
                                       'He rejected the Kaaba',
                                   ],
                        'correct_index': 1,
                        'explanation': 'The clans accepted him as arbiter because of '
                                           'his reputation; his cloak solution gave every '
                                           'clan a part in the honour.',
                        'section': 'The black stone and the rebuilding',
                        'difficulty': 'medium',
                    },
                    {
                        'text': 'A teacher says the Prophet’s early life was '
                                    '“uneventful and irrelevant”. Which response is '
                                    'strongest?',
                        'options': [
                                       'It was irrelevant because revelation is '
                                           'separate from biography',
                                       'The Qur’an itself reads the orphan years as '
                                           'evidence of divine care and as the basis of '
                                           'the command to protect the weak',
                                       'His early life matters only for chronology',
                                       'The sirah is entirely unreliable',
                                   ],
                        'correct_index': 1,
                        'explanation': 'Surah 93 makes the biography part of the '
                                           'message: the one who was sheltered is sent to '
                                           'shelter.',
                        'section': 'Two graves and a grandfather’s house',
                        'difficulty': 'hard',
                    },
                    {
                        'text': 'How should the Bahira story be classified?',
                        'options': [
                                       'A verse of the Qur’an',
                                       'A later sirah report, not in the Qur’an or '
                                           'the two Sahihs, to be told as tradition',
                                       'A hadith in Sahih al-Bukhari',
                                       'A Byzantine chronicle',
                                   ],
                        'correct_index': 1,
                        'explanation': 'The story appears in the later biographical '
                                           'material; it is not Qur’an and not a report '
                                           'of the two Sahih collections.',
                        'section': 'Two graves and a grandfather’s house',
                        'difficulty': 'hard',
                    },
                ],
    },

    'The first revelation': {
        'one_line': 'The night in the cave of Hira, the first five verses, the pause, '
                        'and the first community of believers.',
        'objectives': [
                          'Retell the first revelation from the hadith of Aisha in '
                              'Sahih al-Bukhari.',
                          'Explain the role of Khadija and Waraqa ibn Nawfal at the '
                              'start of the mission.',
                          'Describe the modes of revelation and what they imply about '
                              'the Qur’an.',
                          'Name the first believers and the significance of their '
                              'social range.',
                      ],
        'hook': 'The cave of Hira is a small opening in a bare mountain above Makkah. '
                    'A man of forty went there to be alone. He came down with a sentence '
                    'that would reorder a civilisation: Read. The first word of the '
                    "Qur'an was a command about knowledge, and the first thing it named "
                    'was a pen.',
        'beats': [
                     [
                         'The cave and the night',
                         'Muhammad ﷺ was forty when the first revelation came, in the '
                             'month of Ramadan, in the cave of Hira on Jabal al-Nur, the '
                             'Mountain of Light, above Makkah. The long hadith of Aisha '
                             'in Sahih al-Bukhari (3 and 4953) sets the scene before the '
                             'angel arrives: the Prophet ﷺ first loved seclusion, and his '
                             'dreams came true like the break of dawn. The hadith itself '
                             'counts these true dreams as the beginning of revelation, a '
                             'sign that prophethood was drawing near. He would take '
                             'provisions to the cave, stay there in retreat and worship '
                             'for nights at a time, then return to Khadija and restock '
                             'before going back. The pattern matters: the revelation did '
                             'not begin with a public spectacle but with a prepared heart '
                             'and a settled habit of retreat.\n'
                             '\n'
                             "Then the angel came. 'Read!' he said. 'I am not a reader,' "
                             'the Prophet ﷺ answered. The angel pressed him until he '
                             'could bear it no longer, released him, and said again: '
                             "'Read!' Three times, and then: 'Recite in the name of your "
                             'Lord who created — created man from a clinging substance. '
                             'Recite, and your Lord is the most Generous — who taught by '
                             "the pen — taught man that which he knew not' (96:1-5).\n"
                             '\n'
                             "The first word of the Qur'an is a command to read, and the "
                             'first thing it says about God is that He creates and '
                             'teaches. The revelation begins with knowledge, not with a '
                             'battle.',
                     ],
                     [
                         'Khadija, Waraqa, and the pause',
                         "He came down the mountain trembling and said: 'Cover me, "
                             "cover me.' Khadija wrapped him and listened. She did not "
                             'call him mad or possessed. She answered with his character: '
                             "'By Allah, Allah will never disgrace you: you keep ties of "
                             'kinship, carry the burden of the weak, give to the poor, '
                             "honour the guest and help the truth.' Her response is a "
                             'lesson in itself: she tested the claim against the man she '
                             'knew best, and the man passed.\n'
                             '\n'
                             'Then she took him to her cousin Waraqa ibn Nawfal, an old '
                             'Christian who had studied the scriptures. Waraqa said: '
                             "'This is the same angel who came to Musa. If only I were "
                             "young when your people drive you out.' He knew from "
                             'scripture that a messenger is first rejected by his own '
                             'people.\n'
                             '\n'
                             'Then revelation stopped. The sources call this period the '
                             'fatrah, the interval, and they describe his distress. In '
                             'the same hadith the Prophet ﷺ tells of a second vision: '
                             'walking one day he heard a voice from heaven, looked up and '
                             'saw the same angel who had come to him at Hira, seated on a '
                             'throne between heaven and earth. Terrified, he hurried home '
                             "and again said 'Cover me, cover me,' and then Surah "
                             "al-Muddaththir came: 'O you who are enveloped, arise and "
                             "warn, and your Lord glorify' (74:1-3), followed by the "
                             'commands to purify his garments, shun what is unclean, '
                             'expect no return for his giving, and be patient for his '
                             'Lord (74:4-7). The pause was not abandonment; it was the '
                             'transition from the private encounter to the public '
                             'commission.\n'
                             '\n'
                             'Waraqa died soon after. The first support came from a wife '
                             'and an old Christian scholar: the message was never meant '
                             'to be carried alone.',
                     ],
                     [
                         'How revelation came',
                         'The Prophet ﷺ described several modes of revelation. '
                             'Sometimes it came like the ringing of a bell — the hardest '
                             '— and then the sound cleared and he grasped what was said. '
                             'Sometimes the angel appeared in the form of a man and '
                             'spoke, as the companions once witnessed when an '
                             'unrecognized questioner in white garments sat before him '
                             'and asked about Islam, faith and excellence. Sometimes it '
                             'was a direct address to the heart, with no form at all. '
                             'Aisha said she saw him receive revelation on a bitterly '
                             'cold day and sweat pour from his brow (Sahih al-Bukhari 2). '
                             "The Qur'an calls it a 'heavy word' (73:5) and says that "
                             "were the Qur'an sent down upon a mountain, it would crumble "
                             'and split from fear of Allah (59:21).\n'
                             '\n'
                             'The experience was physical and terrifying, not a gentle '
                             "voice in the mind. The Prophet's ﷺ face changed, his eyes "
                             "closed, he felt the weight; a companion's thigh under his "
                             'hand felt crushed. Yet the content was preserved with equal '
                             "care: the Qur'an calls itself a Reminder and promises its "
                             "preservation: 'Indeed, it is We who sent down the Reminder, "
                             "and indeed We will be its Guardian' (15:9). The hardship "
                             'belonged to the receiving; the message itself was '
                             'memorized, recited and written down.\n'
                             '\n'
                             'The mode also tells us what revelation is not. It is not '
                             "the Prophet's ﷺ religious genius, and it is not a text he "
                             'edited. It is speech from outside the self, received, '
                             "recited and then taught. That is why the Qur'an's own word "
                             'for it is *wahy* — a communication that is given, not '
                             'invented.',
                     ],
                     [
                         'The first believers',
                         'The first Muslim was Khadija, the first to believe him when '
                             'no one else had heard the claim. Then Ali ibn Abi Talib, '
                             "the Prophet's ﷺ young cousin, about ten years old and "
                             'living in his household, raised under his care. Then Zayd '
                             'ibn Haritha, his freed servant, who chose to stay with him '
                             'when his family came to take him home. Then Abu Bakr '
                             'al-Siddiq, a merchant of Banu Taym, whose sincerity and '
                             'wide circle of friends made him the first public caller, '
                             'and who brought five of the future greats: Uthman ibn '
                             "Affan, Zubayr ibn al-Awwam, Abd al-Rahman ibn Awf, Sa'd ibn "
                             'Abi Waqqas and Talha ibn Ubaydullah.\n'
                             '\n'
                             'The call stayed private for about three years. The '
                             'believers met at the house of al-Arqam near Safa, where '
                             'they learned, prayed and were taught in small groups, away '
                             "from the eyes of Quraysh. The Qur'an's command at this "
                             'stage was patience and purification, not confrontation. '
                             "Then came: 'And warn your closest kindred' (26:214), and "
                             'the Prophet ﷺ stood on the hill of Safa and called the '
                             'clans by name to hear the message openly.\n'
                             '\n'
                             'The order of the first believers is itself a lesson: a '
                             'wife, a child, a servant, a merchant and his friends. The '
                             'message did not begin with the powerful. It began with '
                             'people who could be trusted with a secret and a change.',
                     ],
                 ],
        'text': [
                    'ٱقۡرَأۡ بِٱسۡمِ رَبِّكَ ٱلَّذِي خَلَقَ',
                    'Recite in the name of your Lord who created',
                    '96:1',
                    'The first command is to read; the first title of God is Creator; '
                        'the first tool named is the pen. The wider passage runs from '
                        '96:1 to 96:5.',
                ],
        'hadith': [
                      'He came to me and said: “Read!” I said: “I am not a reader.” '
                          'He pressed me until I could bear it no longer, then released '
                          'me and said: “Read!” I said: “I am not a reader.” He pressed '
                          'me a second time, then said: “Recite in the name of your Lord '
                          'who created...”',
                      'Sahih al-Bukhari 3 (the beginning of revelation)',
                      'H — sahih',
                  ],
        'turn': 'Read 96:1-5 in Arabic and English three times. Then write down what '
                    'the first command asks of you: not only to recite, but to read the '
                    'world as a creation, to learn, and to teach. Name one subject you '
                    'have avoided because it seemed too difficult, and one person you '
                    'could teach what you already know. The first revelation makes every '
                    'Muslim a student and a teacher.',
        'slip': '**“The Prophet ﷺ was illiterate, so the command to read was only for '
                    'others.”** The reports say he could not read or write, and that is '
                    'part of the miracle. But the command was addressed to him and, '
                    'through him, to the community. The first five verses praise the pen '
                    'and teaching, and the Prophet ﷺ made the ransom of literate captives '
                    'the teaching of Muslim children. Illiteracy was his condition, not '
                    "the message's ideal.",
        'practice': 'Memorise 96:1-5 in Arabic with one line of meaning for each '
                        'verse. Then teach the five verses to one person, even a child, '
                        'before the week ends.',
        'recap': [
                     'The first revelation came in Ramadan, c. 610 CE, in the cave of '
                         'Hira.',
                     'Its first word was “Read”, and its first theme was creation and '
                         'the pen.',
                     'Khadija and Waraqa recognised the experience and supported him.',
                     'The fatrah was a pause before the public command of 74:1-7.',
                     'The first believers ranged from a wife and a child to a '
                         'merchant and a freed servant.',
                 ],
        'check': [
                     [
                         'Why does the first revelation begin with “Read” rather than '
                             'with a legal command?',
                         'Because the message begins with knowledge of God; the '
                             'Qur’an presents reading, the pen and teaching as the first '
                             'divine gifts, and law comes after the community knows its '
                             'Lord.',
                     ],
                     [
                         'What was the fatrah, and why did it matter?',
                         'It was the pause in revelation after the first encounter; '
                             'it tested the Prophet’s trust and marked the transition to '
                             'the public commission in 74:1-7.',
                     ],
                     [
                         'Name the four first believers and what each represents.',
                         'Khadija the wife, Ali the young cousin, Zayd the freed '
                             'servant and Abu Bakr the merchant; the message began across '
                             'age, class and status.',
                     ],
                 ],
        'key_terms': [
                         [
                             'wahy',
                             'Revelation: communication from Allah to a prophet, '
                                 'received and then conveyed, not composed by the '
                                 'recipient.',
                         ],
                         [
                             'Hira',
                             'The cave on Jabal al-Nur above Makkah where the first '
                                 'revelation came.',
                         ],
                         [
                             'fatrah',
                             'The pause in revelation between the first encounter and '
                                 'the command to warn.',
                         ],
                         [
                             'al-Arqam',
                             'The house of al-Arqam ibn Abi al-Arqam near Safa, where '
                                 'the first Muslims met during the secret phase.',
                         ],
                         [
                             'Jibril',
                             'The angel of revelation, identified by Waraqa as the '
                                 'angel who came to Musa.',
                         ],
                     ],
        'sources': [
                       {
                           'citation': 'Qur’an 96:1-5',
                           'kind': 'quran',
                           'grade': 'quran',
                           'url': '',
                           'note': 'The first revelation.',
                       },
                       {
                           'citation': 'Qur’an 74:1-7',
                           'kind': 'quran',
                           'grade': 'quran',
                           'url': '',
                           'note': 'The command to arise and warn after the pause.',
                       },
                       {
                           'citation': 'Sahih al-Bukhari 3',
                           'kind': 'hadith',
                           'grade': 'sahih',
                           'url': '',
                           'note': 'The long hadith of Aisha on the beginning of '
                                       'revelation.',
                       },
                       {
                           'citation': 'Sahih al-Bukhari 2',
                           'kind': 'hadith',
                           'grade': 'sahih',
                           'url': '',
                           'note': 'The modes of revelation and the physical weight '
                                       'of the experience.',
                       },
                       {
                           'citation': 'Ibn Ishaq, *Sirat Rasul Allah*; al-Tabari, '
                                           '*Tarikh*',
                           'kind': 'book',
                           'grade': 'scholarly',
                           'url': '',
                           'note': 'The cave, Khadija, Waraqa and the first believers.',
                       },
                   ],
        'quiz': [
                    {
                        'text': 'Where did the first revelation take place?',
                        'options': [
                                       'The cave of Hira',
                                       'The cave of Thawr',
                                       'Mount Arafat',
                                       'Mina',
                                   ],
                        'correct_index': 0,
                        'explanation': 'The first revelation came in the cave of Hira '
                                           'on Jabal al-Nur; the cave of Thawr belongs to '
                                           'the Hijra.',
                        'section': 'The cave and the night',
                        'difficulty': 'easy',
                    },
                    {
                        'text': 'Who was the first person to believe in the message?',
                        'options': [
                                       'Aisha',
                                       'Khadija',
                                       'Fatima',
                                       'Sumayya',
                                   ],
                        'correct_index': 1,
                        'explanation': 'Khadija bint Khuwaylid believed immediately '
                                           'and supported the Prophet ﷺ from the first '
                                           'night.',
                        'section': 'The first believers',
                        'difficulty': 'easy',
                    },
                    {
                        'text': 'Why does the first revelation begin with “Read”?',
                        'options': [
                                       'To criticise poetry',
                                       'Because knowledge of God precedes law, and '
                                           'the pen and teaching are named as divine '
                                           'gifts',
                                       'To command military training',
                                       'Because the Arabs were already literate',
                                   ],
                        'correct_index': 1,
                        'explanation': 'The first five verses name creation, the pen '
                                           'and teaching; the message begins with knowing '
                                           'God before regulating society.',
                        'section': 'The cave and the night',
                        'difficulty': 'medium',
                    },
                    {
                        'text': 'What was the fatrah?',
                        'options': [
                                       'The first battle',
                                       'The pause in revelation before the command to '
                                           'warn',
                                       'The migration to Abyssinia',
                                       'The rebuilding of the Kaaba',
                                   ],
                        'correct_index': 1,
                        'explanation': 'The fatrah was the interval after the first '
                                           'encounter; its end is marked by 74:1-7.',
                        'section': 'Khadija, Waraqa, and the pause',
                        'difficulty': 'medium',
                    },
                    {
                        'text': 'A new Muslim says revelation was a single dramatic '
                                    'event and then the Qur’an appeared complete. Which '
                                    'correction is best?',
                        'options': [
                                       'It came in stages over about twenty-three '
                                           'years, in different modes, and was memorised '
                                           'and written during the Prophet’s life',
                                       'It was written after the Prophet’s death',
                                       'It was dictated by Khadija',
                                       'It was revealed only in Madinah',
                                   ],
                        'correct_index': 0,
                        'explanation': 'The Qur’an was revealed piecemeal over '
                                           'roughly twenty-three years and preserved in '
                                           'memory and writing before the Prophet ﷺ died.',
                        'section': 'How revelation came',
                        'difficulty': 'hard',
                    },
                    {
                        'text': 'Sahih al-Bukhari 3 is placed at the very start of '
                                    'the Sahih. What does that placement signal?',
                        'options': [
                                       'The compiler cared only about law',
                                       'The compiler begins with the beginning of '
                                           'revelation, making the first encounter the '
                                           'foundation of the religion’s transmission',
                                       'The hadith is weak',
                                       'The book is arranged by length',
                                   ],
                        'correct_index': 1,
                        'explanation': 'Al-Bukhari opens with “the beginning of '
                                           'revelation”, so the first encounter frames '
                                           'the whole collection.',
                        'section': 'The cave and the night',
                        'difficulty': 'hard',
                    },
                ],
    },

    'Persecution in Makkah': {
        'one_line': 'The public call, the torture of the vulnerable, the boycott and '
                        'the Year of Sorrow — and what the Qur’an teaches about patience '
                        'under pressure.',
        'objectives': [
                          'Trace the shift from the secret phase to the public call '
                              'on Safa.',
                          'Identify the main victims of Makkan persecution and the '
                              'theology of 16:106.',
                          'Explain the boycott of Banu Hashim and the Year of Sorrow.',
                          'Distinguish patience from passivity using the Prophet’s ﷺ '
                              'own strategy.',
                      ],
        'hook': "The first Muslims were not a crowd. They were a merchant's wife, a "
                    'boy, a freed slave and a handful of friends. When the call became '
                    'public, the town did not debate the theology; it went after the '
                    'people who had no clan to protect them. Bilal was laid under a '
                    'boulder in the heat and asked to deny. What he said was one word: '
                    'Ahad.',
        'beats': [
                     [
                         'From the house of al-Arqam to the hill of Safa',
                         'For about three years the believers met quietly at the '
                             'house of al-Arqam ibn Abi al-Arqam, near Safa, where the '
                             "Prophet ﷺ taught and recited Qur'an to a small circle. Then "
                             "came the command of 26:214: 'And warn your closest "
                             "kindred.' He stood on Safa, the hill from which a caller "
                             'summoned the clans whenever danger threatened Makkah, and '
                             'by using that emergency convention he framed the message as '
                             'a matter of life and death. He called the clans of Quraysh '
                             'by name, one by one, until each had answered, and asked '
                             'them to testify that there is no god but Allah. Abu Lahab, '
                             'his own uncle, answered with insult, and Surah al-Masad '
                             "came: 'May the hands of Abu Lahab be ruined, and ruined is "
                             "he' (111:1).\n"
                             '\n'
                             'The public call changed the nature of the conflict. Quraysh '
                             'could tolerate a private religion; it could not tolerate a '
                             'claim that dissolved the tribal gods, the prestige of the '
                             'House and the pilgrimage economy that fed the clans. Their '
                             'response moved through stages: mockery, accusations of '
                             'poetry and sorcery, demands for miracles, offers of money '
                             'and kingship, and finally organised pressure on the '
                             "Prophet's clan and on the converts who had no protection. "
                             "The Qur'an records the accusations and answers them: 'We "
                             "have not taught him poetry' (36:69); 'Say: I am only a "
                             "warner' (38:65); and when they asked for a sign, the answer "
                             "was that the Qur'an itself is the sign (29:51).\n"
                             '\n'
                             'Two conversions in the sixth year shifted the balance. '
                             "Hamza, the Prophet's uncle, a man of standing, accepted "
                             'Islam, and soon after Umar ibn al-Khattab did the same; '
                             'reports say the Muslims then prayed openly near the Kaaba '
                             'for the first time [T]. Quraysh read both names as a threat '
                             'and moved from harassment toward collective punishment.',
                     ],
                     [
                         'The torture of the weak',
                         'The targets were chosen by vulnerability, not by argument. '
                             'In Makkan society, protection came through clan membership; '
                             'slaves and clients (*mawali*) stood outside that shield, so '
                             'they could be hurt with impunity. Bilal ibn Rabah, an '
                             'Abyssinian slave of Umayya ibn Khalaf, was laid on the '
                             'burning sand with a boulder on his chest and told to deny '
                             "Allah. He answered: 'Ahad, Ahad' — One, One — reducing his "
                             'whole faith to the single word his torturers could not take '
                             'from him. Abu Bakr bought him and freed him. Sumayya bint '
                             'Khayyat, the mother of Ammar ibn Yasir, was killed by Abu '
                             'Jahl; she is remembered as the first martyr of Islam. Her '
                             'husband Yasir was killed, and Ammar was tortured until he '
                             'spoke words of denial while his heart remained firm. The '
                             "verse came: 'Whoever disbelieves in Allah after his belief "
                             '— except one who is forced while his heart is secure in '
                             "faith' (16:106).\n"
                             '\n'
                             'Khabbab ibn al-Aratt was burned with hot coals; Zinnira '
                             'lost her sight, and reports say she answered those who '
                             'credited the idols with her affliction by denying they had '
                             'any power [T]. Slaves and clients across the clans were '
                             'beaten, starved and exposed. The rich were rarely tortured; '
                             'they were boycotted, bribed or threatened. The pattern is '
                             'ugly and familiar: a movement of the poor is attacked '
                             'through its poorest members.\n'
                             '\n'
                             'Abu Bakr spent his wealth buying and freeing believers, and '
                             "the Qur'an would later make the freeing of slaves a central "
                             'act of piety (90:13). When torture could not be stopped, '
                             'the Prophet ﷺ directed the vulnerable to Abyssinia, where '
                             'the Negus gave refuge; that migration is covered in Lesson '
                             '6.',
                     ],
                     [
                         'The boycott and the Year of Sorrow',
                         'In about the sixth year of prophethood — c. 616 CE — '
                             'Quraysh wrote a pact and hung it in the Kaaba: no marriage '
                             'with Banu Hashim, no trade, no sale, no purchase, until '
                             'they surrendered the Prophet ﷺ. It was an economic siege '
                             'aimed at a whole clan. Banu Hashim, including its '
                             'non-Muslim members, withdrew to the narrow valley of Abu '
                             "Talib (*shi'b Abi Talib*) and endured about three years of "
                             'hunger in which children were heard crying from want. The '
                             'reports say the pact was finally eaten by termites except '
                             "the words 'In Your name, O Allah', and that some Quraysh "
                             'were ashamed of it and worked to have it annulled [T]. The '
                             'boycott was lifted around 619.\n'
                             '\n'
                             "Then came the Year of Sorrow (*'am al-huzn*). Abu Talib "
                             'died, and Khadija died three days later. Abu Talib had '
                             'never accepted Islam yet had shielded his nephew for '
                             'decades; Khadija had been the first believer and his '
                             'closest support. The Prophet ﷺ had lost both his protector '
                             'and his dearest companion in the same season, and with the '
                             'clan shield gone, persecution in Makkah became open again.\n'
                             '\n'
                             "He went to Ta'if, some ninety kilometres southeast, with "
                             'Zayd ibn Haritha to seek help from the Thaqif; they '
                             'rejected him and set the street boys on him. He took refuge '
                             "in an orchard and prayed: 'To You I complain of my weakness "
                             "and my lack of resource.' On the way back, the angel of the "
                             "mountains offered to crush the town. He said: 'No; perhaps "
                             'Allah will bring from their descendants those who worship '
                             "Him alone.' Reports say he entered Makkah under the "
                             "protection of the non-Muslim chief Mut'im ibn Adi [T].",
                     ],
                     [
                         'The theology of patience and its limits',
                         "The Qur'an does not promise that patience will be painless. "
                             "It says: 'Do people think they will be left to say: We "
                             "believe, and not be tested?' (29:2); 'Or do you think you "
                             'will enter Paradise without such trials as came to those '
                             "who passed before you?' (2:214); 'You will surely be tested "
                             "in your possessions and your selves' (3:186). Suffering is "
                             'not a sign of abandonment but the ordinary condition of '
                             'faith. Surah al-Buruj (85:1-10) opens with an oath by the '
                             'sky of constellations, the promised Day, the witness and '
                             'the witnessed, then remembers the Christians of Najran '
                             'burned in a trench for their faith, and declares that those '
                             'who tortured the believing men and women and did not repent '
                             'face the punishment of Hell and the Burning Fire. The '
                             "Qur'an takes the side of the tortured, not the torturer.\n"
                             '\n'
                             'But patience is not passivity. The Prophet ﷺ negotiated, '
                             'sought protection, sent the vulnerable to Abyssinia and '
                             'finally migrated. 16:106 permits a coerced word of denial '
                             'when the heart is firm, and Islamic law builds on that '
                             'concession: what is said under unbearable compulsion does '
                             "not undo faith, since faith lives in the heart — Ammar's "
                             'case is its living precedent. The Prophet ﷺ also prayed for '
                             "relief, as at Ta'if, and accepted help from non-Muslims "
                             "such as the Negus and Mut'im ibn Adi.\n"
                             '\n'
                             'The balance is the lesson: endurance of what cannot be '
                             'changed, action on what can. The Makkan period is not a '
                             'model of quiet suffering; it is a model of steady, creative '
                             'survival under pressure.',
                     ],
                 ],
        'text': [
                    'مَن كَفَرَ بِٱللَّهِ مِنۢ بَعۡدِ إِيمَٰنِهِۦٓ إِلَّا مَنۡ '
                        'أُكۡرِهَ وَقَلۡبُهُۥ مُطۡمَئِنُّۢ بِٱلۡإِيمَٰنِ وَلَٰكِن مَّن '
                        'شَرَحَ بِٱلۡكُفۡرِ صَدۡرٗا فَعَلَيۡهِمۡ غَضَبٞ مِّنَ ٱللَّهِ '
                        'وَلَهُمۡ عَذَابٌ عَظِيمٞ',
                    'Whoever disbelieves in Allah after his belief... except for one '
                        'who is forced [to renounce his religion] while his heart is '
                        'secure in faith. But those who [willingly] open their breasts to '
                        'disbelief, upon them is wrath from Allah, and for them is a '
                        'great punishment',
                    '16:106',
                    'The verse distinguishes the tongue from the heart: compulsion '
                        'under torture is not apostasy. It is one of the clearest '
                        "Qur'anic limits on endurance.",
                ],
        'hadith': [
                      'We complained to the Messenger of Allah ﷺ while he was lying '
                          'in the shade of the Kaaba. He said: “By Allah, this matter '
                          'will be completed until a rider travels from San’a to '
                          'Hadramawt fearing none but Allah, but you are hasty.”',
                      'Sahih al-Bukhari 3612',
                      'H — sahih',
                  ],
        'turn': 'List the forms of pressure in this period — mockery, accusation, '
                    'torture, boycott, loss, exile. Then list the responses: patience, '
                    'purchase and manumission, negotiation, migration, prayer. Ask which '
                    'pair describes a situation you know. The lesson is not that '
                    'suffering is good; it is that the community survived by combining '
                    'endurance with strategy.',
        'slip': '**“The early Muslims just waited and prayed.”** They did pray, and '
                    'they waited when they had to. But they also bought slaves to free '
                    'them, sent a delegation to Abyssinia, sought the protection of Abu '
                    "Talib and of clans outside Quraysh, negotiated with Ta'if, and "
                    "finally planned a migration. Patience in the Qur'an is not the "
                    'absence of strategy; it is the refusal to abandon the message while '
                    'using every lawful means.',
        'practice': 'Choose one person in your community who is under pressure for '
                        'their faith or their honesty. Do one concrete thing this week: a '
                        'visit, a loan, a public defence, a meal. Then write two lines on '
                        'what you did and what it cost.',
        'recap': [
                     'The public call on Safa turned a private movement into a '
                         'confrontation with Quraysh.',
                     'The weakest converts bore the worst torture; Bilal and Sumayya '
                         'are its symbols.',
                     'The boycott of Banu Hashim lasted about three years and failed.',
                     'The Year of Sorrow cost the Prophet ﷺ both Abu Talib and Khadija.',
                     'Patience is endurance plus lawful strategy, not passivity.',
                 ],
        'check': [
                     [
                         'Who is remembered as the first martyr of Islam, and what '
                             'does her death show?',
                         'Sumayya bint Khayyat, killed by Abu Jahl; her death shows '
                             'that the persecution targeted the vulnerable and that the '
                             'community remembered its martyrs.',
                     ],
                     [
                         'Why does 16:106 distinguish the tongue from the heart?',
                         'It allows a coerced denial under torture while affirming '
                             'that faith resides in the heart; it sets a limit on what '
                             'endurance can demand.',
                     ],
                     [
                         'Why did the boycott of Banu Hashim fail?',
                         'It punished the whole clan, including non-Muslims, shamed '
                             'some Quraysh, and the pact decayed; the clan did not '
                             'surrender the Prophet ﷺ.',
                     ],
                 ],
        'key_terms': [
                         [
                             'shi’b Abi Talib',
                             'The valley of Abu Talib where Banu Hashim were confined '
                                 'during the boycott.',
                         ],
                         [
                             '‘am al-huzn',
                             'The Year of Sorrow, c. 619 CE, when Abu Talib and '
                                 'Khadija died.',
                         ],
                         [
                             'sabr',
                             'Steadfast endurance of hardship without abandoning '
                                 'faith or resorting to injustice.',
                         ],
                         [
                             'rukhsa',
                             'A legal concession, such as the permission of 16:106 to '
                                 'utter disbelief under compulsion while the heart '
                                 'remains faithful.',
                         ],
                         [
                             'fitna',
                             'Trial or persecution that tests faith; the Qur’an calls '
                                 'persecution worse than killing (2:217).',
                         ],
                     ],
        'sources': [
                       {
                           'citation': 'Qur’an 16:106',
                           'kind': 'quran',
                           'grade': 'quran',
                           'url': '',
                           'note': 'The concession under compulsion.',
                       },
                       {
                           'citation': 'Qur’an 85:1-10',
                           'kind': 'quran',
                           'grade': 'quran',
                           'url': '',
                           'note': 'The people of the trench and the curse on '
                                       'persecutors.',
                       },
                       {
                           'citation': 'Qur’an 29:2',
                           'kind': 'quran',
                           'grade': 'quran',
                           'url': '',
                           'note': 'Testing is part of the claim of faith.',
                       },
                       {
                           'citation': 'Sahih al-Bukhari 3612',
                           'kind': 'hadith',
                           'grade': 'sahih',
                           'url': '',
                           'note': 'Khabbab’s complaint and the Prophet’s answer.',
                       },
                       {
                           'citation': 'Ibn Ishaq, *Sirat Rasul Allah*; al-Tabari, '
                                           '*Tarikh*',
                           'kind': 'book',
                           'grade': 'scholarly',
                           'url': '',
                           'note': 'The boycott, the torture narratives and the '
                                       'journey to Ta’if.',
                       },
                   ],
        'quiz': [
                    {
                        'text': 'Who is remembered as the first martyr of Islam?',
                        'options': [
                                       'Khadija',
                                       'Sumayya bint Khayyat',
                                       'Aisha',
                                       'Fatima',
                                   ],
                        'correct_index': 1,
                        'explanation': 'Sumayya, the mother of Ammar ibn Yasir, was '
                                           'killed by Abu Jahl for her faith.',
                        'section': 'The torture of the weak',
                        'difficulty': 'easy',
                    },
                    {
                        'text': 'What was the Year of Sorrow?',
                        'options': [
                                       'The year of the boycott of Banu Hashim',
                                       'The year Abu Talib and Khadija died',
                                       'The year of the first revelation',
                                       'The year of the conquest of Makkah',
                                   ],
                        'correct_index': 1,
                        'explanation': 'In c. 619 CE the Prophet ﷺ lost his protector '
                                           'Abu Talib and his wife Khadija within days.',
                        'section': 'The boycott and the Year of Sorrow',
                        'difficulty': 'easy',
                    },
                    {
                        'text': 'Why does 16:106 distinguish the tongue from the heart?',
                        'options': [
                                       'To encourage lying',
                                       'To allow a coerced denial under torture while '
                                           'affirming that faith remains in the heart',
                                       'To forbid all migration',
                                       'To make torture lawful',
                                   ],
                        'correct_index': 1,
                        'explanation': 'The verse protects the person forced to speak '
                                           'disbelief while their heart is firm, and it '
                                           'condemns only those who embrace disbelief.',
                        'section': 'The theology of patience and its limits',
                        'difficulty': 'medium',
                    },
                    {
                        'text': 'Why did the boycott of Banu Hashim fail?',
                        'options': [
                                       'The clan surrendered the Prophet ﷺ',
                                       'It punished the whole clan, shamed some '
                                           'Quraysh and the pact decayed',
                                       'The Muslims had an army',
                                       'Abu Lahab defended the Muslims',
                                   ],
                        'correct_index': 1,
                        'explanation': 'The boycott was collective punishment; it did '
                                           'not break the clan’s protection and was '
                                           'eventually abandoned.',
                        'section': 'The boycott and the Year of Sorrow',
                        'difficulty': 'medium',
                    },
                    {
                        'text': 'A young Muslim is pressured at work to hide his '
                                    'prayer. Which response best reflects this lesson?',
                        'options': [
                                       'Abandon the prayer until retirement',
                                       'Combine patience with lawful strategy: pray '
                                           'discreetly where possible, seek protection, '
                                           'and do not abandon the obligation',
                                       'Confront every colleague aggressively',
                                       'Leave Islam secretly',
                                   ],
                        'correct_index': 1,
                        'explanation': 'The Makkan precedent combines endurance with '
                                           'prudent action; the obligation remains while '
                                           'the means are chosen wisely.',
                        'section': 'The theology of patience and its limits',
                        'difficulty': 'hard',
                    },
                    {
                        'text': 'Surah 85 refers to “the people of the trench”. How '
                                    'do we know which event it means?',
                        'options': [
                                       'The Qur’an names the king',
                                       'The Qur’an gives the event without a name; '
                                           'the sirah and Yemeni tradition identify the '
                                           'Najran martyrs under Dhu Nuwas, so the '
                                           'identification is a later report',
                                       'It is a hadith in Sahih Muslim',
                                       'It refers to Badr',
                                   ],
                        'correct_index': 1,
                        'explanation': 'The Qur’an tells the story without naming the '
                                           'place or ruler; the identification with '
                                           'Najran comes from later historical reports.',
                        'section': 'The theology of patience and its limits',
                        'difficulty': 'hard',
                    },
                ],
    },

    'Abyssinia': {
        'one_line': 'The two migrations to Abyssinia, the court of the Negus, and the '
                        'first Muslim experiment in living as a minority under a just '
                        'non-Muslim ruler.',
        'objectives': [
                          'Give the dates, numbers and routes of the two Abyssinian '
                              'migrations.',
                          'Summarise Ja’far’s speech and the Negus’s response.',
                          'Explain why the Quraysh envoys failed.',
                          'Draw the ethical principles of the first Muslim diaspora.',
                      ],
        'hook': 'In 615 CE a small group of Muslims crossed the Red Sea and asked a '
                    'Christian king for protection. They had no army, no treaty and no '
                    "money. They had a surah about Maryam and a spokesman named Ja'far. "
                    'The king listened, wept, and refused to hand them over. It was the '
                    'first Muslim diaspora — and it was not a defeat.',
        'beats': [
                     [
                         'Two migrations, one refuge',
                         'In about 615 CE, in the fifth year of prophethood, as '
                             'persecution in Makkah grew unbearable for some believers, '
                             "the Prophet ﷺ told them: 'Go to the land of Abyssinia, for "
                             "there is a king there under whom no one is wronged.' The "
                             'first group was small — eleven men and four women, '
                             'according to Ibn Ishaq — led by Uthman ibn Affan and his '
                             "wife Ruqayya, the Prophet's daughter. They crossed the Red "
                             "Sea from the port of Shu'ayba, near present-day Jeddah, and "
                             'settled in Aksum, the Christian kingdom in the highlands of '
                             'Ethiopia. A false report that Quraysh had accepted Islam '
                             'drew some of that first group home before long [T].\n'
                             '\n'
                             'A second, larger migration followed in about 616-617, '
                             'including eighty-three men and eighteen or nineteen women, '
                             "led by Ja'far ibn Abi Talib, the Prophet's cousin and Ali's "
                             'elder brother, known for his composure and eloquence. The '
                             'numbers come from the sirah and are approximate, but the '
                             'pattern is clear: a community under pressure used a foreign '
                             'refuge, not as a permanent home, but as a place to survive '
                             'and regroup.\n'
                             '\n'
                             'Abyssinia was not a Muslim country. It was a Christian '
                             'kingdom, converted since the fourth century, with its own '
                             "language, Ge'ez liturgy and politics. 'Al-Najashi' is the "
                             "Arabic form of the Ge'ez title negus, meaning king; reports "
                             'give his personal name as Ashama ibn Abjar [T]. The Muslims '
                             'went there because its ruler was known for justice, and '
                             'that deliberate choice is part of what the episode teaches.',
                     ],
                     [
                         'Ja’far’s speech',
                         'Quraysh, alarmed that the Muslims had found protection '
                             'beyond their reach, sent two envoys, Amr ibn al-As — not '
                             "yet a Muslim himself — and Abdullah ibn Abi Rabi'a, "
                             'carrying gifts, reportedly fine leather goods prized in '
                             'Abyssinia [T], for the king and his generals. Amr first '
                             'courted the generals, arguing that the Muslims were rebels '
                             "who had abandoned their fathers' religion without adopting "
                             "the king's [T]. The Negus refused to judge without hearing "
                             'the accused, summoned the Muslims, and asked what this new '
                             'religion was.\n'
                             '\n'
                             "Ja'far stood and gave the speech the sirah preserves: 'O "
                             'King, we were a people in ignorance, worshipping idols, '
                             'eating carrion, committing indecencies, cutting kinship and '
                             'oppressing our neighbours. Then Allah sent us a Messenger '
                             'from among us, whose lineage, truthfulness, trustworthiness '
                             'and chastity we know. He called us to worship Allah alone '
                             'and to give up the stones and idols our fathers worshipped, '
                             'to speak the truth, to return trusts, to keep ties, to be '
                             "good neighbours and to refrain from blood and shame.' The "
                             "phrase 'people in ignorance' renders jahiliyyah, the "
                             "pre-Islamic moral order Ja'far lists item by item.\n"
                             '\n'
                             'The Negus asked whether they had anything from their book. '
                             "Ja'far recited from Surah Maryam (19:1-98), the chapter "
                             'whose opening verses mention the mercy of the Lord to His '
                             'servant Zakariyya (19:1-2) and which centres on Maryam and '
                             'Isa. The king wept until his beard was wet, and the bishops '
                             "wept with him. He said: 'This and what Musa brought come "
                             "from the same lamp.' Then he refused to surrender them.\n"
                             '\n'
                             "The Qur'an would later describe such people: 'You will find "
                             'the nearest of them in affection to the believers those who '
                             'say: We are Christians, because among them are priests and '
                             "monks and because they are not arrogant' (5:82), and 'when "
                             'they hear what has been sent down to the Messenger, you see '
                             'their eyes overflowing with tears because of the truth they '
                             "recognize' (5:83).",
                     ],
                     [
                         'The envoys and the failed bribe',
                         'The Quraysh envoys did not give up. They went to the '
                             "Negus's court twice, according to the reports, and on the "
                             'second attempt argued that the Muslims had said a dreadful '
                             "thing about Isa and Maryam, hoping to exploit the kingdom's "
                             "own faith against the refugees. The Negus summoned Ja'far "
                             "again and asked what the Qur'an said about Isa. Ja'far "
                             "answered: 'He is the servant of Allah and His word, which "
                             "He bestowed on Maryam, and a spirit from Him' — wording "
                             "that parallels the Qur'an's own description of Isa (4:171). "
                             "He recited the opening of Surah Maryam: 'Kaf, Ha, Ya, Ain, "
                             'Sad. A mention of the mercy of your Lord to His servant '
                             "Zakariyya' (19:1-2).\n"
                             '\n'
                             "The king took a straw from the floor and said: 'By Allah, "
                             "Isa is not more than this compared to what you have said.' "
                             "He returned the gifts to the envoys and said: 'Allah has "
                             'given me a kingdom, and you want me to take a bribe for it? '
                             "Go back; I will not surrender them.' The envoys left "
                             "humiliated, and Amr's second strategy had failed exactly as "
                             'the first had: the king judged by what he heard, not by '
                             'what the gifts promised.\n'
                             '\n'
                             'The story is preserved through Umm Salama, who was present '
                             'as a young girl in the migrant community, and through Ibn '
                             'Ishaq. Its details are later reports, but its core — the '
                             'refusal to extradite refugees, the hearing granted to the '
                             "accused before judgment, and the defence of a minority's "
                             'scripture — is consistent across the sources and is the '
                             'reason the episode is remembered.',
                     ],
                     [
                         'The first diaspora and the ethics of refuge',
                         'The Abyssinian migration is the first Muslim diaspora. It '
                             'established several principles. First, a Muslim may live '
                             'under a just non-Muslim ruler when staying at home means '
                             'persecution; the Prophet ﷺ himself told them to go. Second, '
                             "the Muslim's loyalty to the host country is real: the "
                             'migrants did not plot against the Negus, and when some '
                             'later returned to Madinah they did so openly, with the '
                             "king's permission. Third, the community's identity is "
                             'carried by its worship and its scripture, not by political '
                             'control — the migrants kept their faith alive in Abyssinia '
                             'with no state of their own.\n'
                             '\n'
                             "The Qur'an praises those who emigrated for Allah: 'And "
                             'those who emigrated for Allah after being oppressed — We '
                             'will surely settle them in a good place in this world, and '
                             "the reward of the Hereafter is greater' (16:41). It also "
                             "praises the believers among the People of the Book: 'Those "
                             'to whom We gave the Book before it believe in it... and '
                             'when it is recited to them they say: We believe in it; '
                             "indeed it is the truth from our Lord' (28:52-53), adding "
                             "that they turn away from idle talk and say, 'We have our "
                             "deeds and you have yours; peace be upon you' (28:55). A "
                             'third passage promises those who emigrated, were driven '
                             "from their homes and harmed in Allah's cause that their "
                             'misdeeds will be removed and they will enter gardens '
                             'beneath which rivers flow (3:195).\n'
                             '\n'
                             'The Negus died in 9 AH / 630 CE. The Prophet ﷺ announced '
                             'his death on the day it happened and led the companions in '
                             'a funeral prayer in absentia, an act recorded in '
                             'al-Bukhari; reports also describe the king as having '
                             "privately embraced Islam [T]. Ja'far returned in 7 AH, "
                             'arriving around the time of Khaybar, and was received with '
                             "joy [T]; he was killed the following year at Mu'tah. The "
                             'refuge had done its work.',
                     ],
                 ],
        'text': [
                    '۞لَتَجِدَنَّ أَشَدَّ ٱلنَّاسِ عَدَٰوَةٗ لِّلَّذِينَ ءَامَنُواْ '
                        'ٱلۡيَهُودَ وَٱلَّذِينَ أَشۡرَكُواْۖ وَلَتَجِدَنَّ أَقۡرَبَهُم '
                        'مَّوَدَّةٗ لِّلَّذِينَ ءَامَنُواْ ٱلَّذِينَ قَالُوٓاْ إِنَّا '
                        'نَصَٰرَىٰۚ ذَٰلِكَ بِأَنَّ مِنۡهُمۡ قِسِّيسِينَ وَرُهۡبَانٗا '
                        'وَأَنَّهُمۡ لَا يَسۡتَكۡبِرُونَ',
                    'You will surely find the most intense of the people in animosity '
                        'toward the believers [to be] the Jews and those who associate '
                        'others with Allah; and you will find the nearest of them in '
                        'affection to the believers those who say, "We are Christians." '
                        'That is because among them are priests and monks and because '
                        'they are not arrogant',
                    '5:82',
                    'The verse is a historical observation, not a permanent ranking '
                        'of communities: the next verse praises those who weep at the '
                        'truth.',
                ],
        'hadith': [
                      'The Prophet ﷺ announced the death of the Negus on the day he '
                          'died and said: “Ask forgiveness for your brother.”',
                      'Sahih al-Bukhari, Book of Funerals (Kitab al-Jana’iz)',
                      'H — sahih',
                  ],
        'turn': "Imagine you are Ja'far, with one speech and no weapons, before a "
                    'king whose language and religion are not yours. Write the three '
                    'sentences you would choose: what your community was, what the '
                    'message changed, and what you ask for. Then compare it with the '
                    'speech in the lesson. The exercise teaches the difference between '
                    "apologetics and testimony: Ja'far did not flatter the king or hide "
                    'his faith; he described a transformation and asked for justice.',
        'slip': '**“The Muslims went to Abyssinia to form a political alliance.”** '
                    'They went for protection, not to acquire a state. The Negus was a '
                    'Christian king; the Muslims did not claim his throne, raise an army '
                    'or proselytise his court by force. They asked for justice and '
                    'offered their testimony. The episode is a precedent for Muslim '
                    'minorities, not a blueprint for conquest.',
        'practice': 'Find out one thing about a refugee or migrant family in your '
                        'area — where they came from, what they need, which organisation '
                        'helps them. Then do one small thing: a donation, a lift, an '
                        'introduction, a conversation.',
        'recap': [
                     'The first migration to Abyssinia was c. 615 CE, the second c. '
                         '616-617.',
                     'The Muslims sought a just Christian king, not a political '
                         'alliance.',
                     'Ja’far’s speech described a moral transformation and asked for '
                         'justice.',
                     'The Negus refused the Quraysh bribes and protected the refugees.',
                     'The episode is the first Muslim diaspora and a precedent for '
                         'minority life.',
                 ],
        'check': [
                     [
                         'Why did the Muslims choose Abyssinia rather than a nearby '
                             'Arab town?',
                         'Because its king was known for justice and could protect '
                             'them from Quraysh; the Prophet ﷺ explicitly named the land '
                             'where no one was wronged.',
                     ],
                     [
                         'What was the core of Ja’far’s speech to the Negus?',
                         'He described the community before Islam, the Prophet’s ﷺ '
                             'truthfulness, the call to worship Allah alone and the moral '
                             'reform it brought, then asked the king for justice.',
                     ],
                     [
                         'Why did the Negus refuse to surrender the Muslims?',
                         'He was moved by the Qur’an, convinced they were not '
                             'criminals, and rejected the envoys’ bribes; he saw the '
                             'request as a matter of justice, not diplomacy.',
                     ],
                 ],
        'key_terms': [
                         [
                             'al-Najashi',
                             'The title of the king of Aksum; the ruler who protected '
                                 'the Muslim migrants was Ashamah ibn Abjar.',
                         ],
                         [
                             'Habasha',
                             'Abyssinia, the Christian kingdom of Aksum in the '
                                 'Ethiopian highlands.',
                         ],
                         [
                             'aman',
                             'Safe conduct or protection granted to a person or '
                                 'group; the Negus gave the Muslims aman.',
                         ],
                         [
                             'muhajirun',
                             'Those who emigrate for the sake of Allah; the '
                                 'Abyssinian migrants are the first muhajirun.',
                         ],
                         [
                             'dar al-hijra',
                             'A land of refuge to which Muslims migrate when they '
                                 'cannot practise their faith at home.',
                         ],
                     ],
        'sources': [
                       {
                           'citation': 'Qur’an 5:82-83',
                           'kind': 'quran',
                           'grade': 'quran',
                           'url': '',
                           'note': 'The praise of humble Christians who weep at the '
                                       'truth.',
                       },
                       {
                           'citation': 'Qur’an 19:1-33',
                           'kind': 'quran',
                           'grade': 'quran',
                           'url': '',
                           'note': 'The surah Ja’far recited at the Negus’s court.',
                       },
                       {
                           'citation': 'Sahih al-Bukhari, Book of Funerals',
                           'kind': 'hadith',
                           'grade': 'sahih',
                           'url': '',
                           'note': 'The Prophet’s prayer for the Negus after his death.',
                       },
                       {
                           'citation': 'Ibn Ishaq, *Sirat Rasul Allah*',
                           'kind': 'book',
                           'grade': 'scholarly',
                           'url': '',
                           'note': 'The migrations, the court scene and Ja’far’s '
                                       'speech.',
                       },
                       {
                           'citation': 'Musnad Ahmad, the report of Umm Salama',
                           'kind': 'book',
                           'grade': 'scholarly',
                           'url': '',
                           'note': 'An eyewitness account of the Negus’s court.',
                       },
                   ],
        'quiz': [
                    {
                        'text': 'Which king received the Muslim migrants in Abyssinia?',
                        'options': [
                                       'Heraclius',
                                       'Al-Najashi',
                                       'Chosroes',
                                       'Al-Muqawqis',
                                   ],
                        'correct_index': 1,
                        'explanation': 'Al-Najashi was the title of the king of '
                                           'Aksum; Heraclius was the Byzantine emperor.',
                        'section': 'Two migrations, one refuge',
                        'difficulty': 'easy',
                    },
                    {
                        'text': 'Who led the second migration and spoke at the court?',
                        'options': [
                                       'Abu Bakr',
                                       'Umar',
                                       'Ja’far ibn Abi Talib',
                                       'Hamza',
                                   ],
                        'correct_index': 2,
                        'explanation': 'Ja’far ibn Abi Talib led the larger migration '
                                           'and delivered the speech before the Negus.',
                        'section': 'Ja’far’s speech',
                        'difficulty': 'easy',
                    },
                    {
                        'text': 'Why did the Negus refuse the Quraysh envoys?',
                        'options': [
                                       'He feared the Muslims’ army',
                                       'He was moved by the Qur’an and refused to '
                                           'surrender refugees or accept bribes',
                                       'He wanted an alliance with Makkah',
                                       'The envoys never arrived',
                                   ],
                        'correct_index': 1,
                        'explanation': 'The king wept at Surah Maryam and rejected '
                                           'the gifts, saying he would not surrender the '
                                           'Muslims.',
                        'section': 'The envoys and the failed bribe',
                        'difficulty': 'medium',
                    },
                    {
                        'text': 'What does 5:82-83 praise about the Christians?',
                        'options': [
                                       'Their wealth',
                                       'Their priests and monks and their humility '
                                           'before the truth',
                                       'Their army',
                                       'Their trade routes',
                                   ],
                        'correct_index': 1,
                        'explanation': 'The verses name priests and monks who are not '
                                           'arrogant and who weep when they hear the '
                                           'truth.',
                        'section': 'Ja’far’s speech',
                        'difficulty': 'medium',
                    },
                    {
                        'text': 'A Muslim family is persecuted at home and offered '
                                    'asylum abroad. What does the Abyssinian precedent '
                                    'suggest?',
                        'options': [
                                       'They must stay and fight regardless',
                                       'They may migrate to a just ruler, preserve '
                                           'their worship, remain loyal to the host and '
                                           'return when safe',
                                       'They should abandon their religion',
                                       'They should seize the host country’s government',
                                   ],
                        'correct_index': 1,
                        'explanation': 'The migrants sought protection, practised '
                                           'their faith, stayed loyal and later returned '
                                           'with permission.',
                        'section': 'The first diaspora and the ethics of refuge',
                        'difficulty': 'hard',
                    },
                    {
                        'text': 'The detailed speech of Ja’far comes to us mainly '
                                    'through which route?',
                        'options': [
                                       'A verse of the Qur’an',
                                       'Umm Salama’s report and Ibn Ishaq’s sirah',
                                       'A sahih hadith in Bukhari',
                                       'A Byzantine chronicle',
                                   ],
                        'correct_index': 1,
                        'explanation': 'The court scene is preserved in the sirah and '
                                           'in Umm Salama’s eyewitness report, not in the '
                                           'Qur’an or the two Sahihs.',
                        'section': 'The envoys and the failed bribe',
                        'difficulty': 'hard',
                    },
                ],
    },

    "Isra and Mi'raj": {
        'one_line': 'The Night Journey from Makkah to Jerusalem and the ascent '
                        'through the heavens, and the gift of the five prayers.',
        'objectives': [
                          'Retell the Isra and Mi’raj from Qur’an 17:1 and the hadith '
                              'collections.',
                          'Explain the meeting with the prophets and the gift of the '
                              'five prayers.',
                          'Describe the reaction of Quraysh and the response of Abu '
                              'Bakr.',
                          'Interpret the journey’s meaning for prayer, Jerusalem and '
                              'the unity of prophethood.',
                      ],
        'hook': 'Before dawn the Prophet ﷺ was in Makkah. By morning he had stood in '
                    'Jerusalem, passed through the heavens and returned. Quraysh laughed '
                    'at the story. Abu Bakr said: “If he said it, he spoke the truth.” '
                    'The journey is the hinge between the Makkan years of loss and the '
                    'founding of the community.',
        'beats': [
                     [
                         'The night journey',
                         "Surah al-Isra opens with the event: 'Exalted is He who took "
                             'His servant by night from al-Masjid al-Haram to al-Masjid '
                             'al-Aqsa, whose surroundings We have blessed, to show him '
                             "some of Our signs' (17:1). The Qur'an names the two "
                             'sanctuaries and the purpose, but not the mount, the angel '
                             'or the details. Those come from the hadith.\n'
                             '\n'
                             'The Prophet ﷺ was in Makkah, in about 620-621 CE, near the '
                             'end of the Makkan period. Jibril brought a white beast '
                             'called al-Buraq, larger than a donkey and smaller than a '
                             'mule, whose stride reached as far as its sight. They '
                             'travelled to Jerusalem, where the Prophet ﷺ led the '
                             'prophets in prayer at al-Aqsa. He was offered two cups, '
                             'milk and wine, and chose the milk; Jibril said he had '
                             'chosen the natural religion, the fitra, the sound inborn '
                             'disposition. The choice pointed to a path of clarity and '
                             'moderation, not intoxication, and it came years before wine '
                             'was formally forbidden in Madinah.\n'
                             '\n'
                             "The night journey is mentioned in the Qur'an only here, but "
                             'it is firmly established in the hadith and in the practice '
                             'of the community. The fullest single account is the long '
                             'narration reported in Sahih al-Bukhari 3207 and Sahih '
                             'Muslim 162, and the same events appear with further chains '
                             'elsewhere in the collections. The details of the route and '
                             'the beast are reported with multiple chains; the meaning is '
                             'not in the geography but in the honour and the signs.',
                     ],
                     [
                         'The ascent',
                         'From Jerusalem the Prophet ﷺ ascended through the heavens. '
                             'At each gate Jibril asked for entry, and the Prophet ﷺ met '
                             'the prophets of the past. The narration places Adam in the '
                             'first heaven, Isa and Yahya in the second, Yusuf in the '
                             'third, Idris in the fourth, Harun in the fifth, Musa in the '
                             'sixth and Ibrahim in the seventh. The meeting is a vision '
                             'of the unity of the prophetic line: the same message, '
                             'carried by different men, welcomed by the last of them. The '
                             "Qur'an states the principle: 'We make no distinction "
                             "between any of His messengers' (2:285). His leading of the "
                             'prophets in prayer at al-Aqsa before the ascent showed his '
                             'station among them as their imam.\n'
                             '\n'
                             'He reached the Sidrat al-Muntaha, the lote tree at the '
                             'boundary, and was shown the House of the angels, al-Bayt '
                             "al-Ma'mur, the frequented house, and the signs of his Lord. "
                             "The Qur'an describes the vision in Surah al-Najm, which "
                             "opens 'By the star when it descends' and tells of what he "
                             "saw 'by the lote tree of the boundary' (53:1-18). The "
                             'language is careful: the heart did not lie about what it '
                             'saw, and the eye did not swerve.\n'
                             '\n'
                             'The gift of the journey was the prayer. The hadith says '
                             'that fifty prayers were enjoined, and the Prophet ﷺ kept '
                             'asking for a reduction until five remained, with the reward '
                             'of fifty. Musa advised him to ask for more, but he was '
                             'ashamed to return again. The five daily prayers are the '
                             'lasting fruit of the night.',
                     ],
                     [
                         'The morning after',
                         'In the morning the Prophet ﷺ told the story. Quraysh saw an '
                             'opportunity: they went to Abu Bakr and asked whether he '
                             'believed that his companion had travelled to Jerusalem and '
                             "back in a night. He said: 'If he said it, then it is true. "
                             'I believe him in what is greater than that, the revelation '
                             "from heaven.' That is why he is called al-Siddiq, the one "
                             'who confirms. His belief rested not on evidence he could '
                             'check but on trust in the truthfulness of the Messenger, '
                             'and it became the model of faith itself: acceptance of the '
                             'unseen on the word of the one who never lies.\n'
                             '\n'
                             'The reports describe a test: the Prophet ﷺ described the '
                             'caravan of Quraysh on the road, and later it arrived as he '
                             'had said [T]. Some accepted; most did not, and some who had '
                             'recently entered Islam are said to have turned back [T]. '
                             "The Qur'an does not argue the case; it presents the journey "
                             'as a sign for those who believe and a test for those who do '
                             'not, and a number of commentators connect to this the words '
                             "'We did not make the vision We showed you except as a trial "
                             "for the people' (17:60).\n"
                             '\n'
                             'Scholars differ on whether the journey was bodily while '
                             'awake or a vision of the soul. The majority of Sunni '
                             "scholars hold that it was bodily, based on 17:1, where 'His "
                             "servant' ('abd) denotes the whole person, body and soul, "
                             'and on the hadith; some earlier authorities allowed a '
                             'spiritual reading. The disagreement is old and should be '
                             'described with adab, not used as a test of faith.',
                     ],
                     [
                         'What the journey means',
                         'The journey came after the Year of Sorrow and the rejection '
                             "at Ta'if. Its first meaning is consolation: the Prophet ﷺ "
                             'who had been driven out of one town was welcomed by the '
                             "prophets and honoured by his Lord. The Qur'an says the "
                             "purpose was 'to show him some of Our signs' (17:1), and the "
                             'signs were not only cosmic; they were the confirmation of '
                             'his place in the prophetic line. The journey answered grief '
                             'with rank: the man refused by Quraysh was received by Adam, '
                             'Ibrahim, Musa and Isa in person.\n'
                             '\n'
                             'Its second meaning is prayer. The five daily prayers were '
                             'not instituted in Madinah or in the cave of Hira; they were '
                             'given on the night of the ascent, the only command '
                             'prescribed above the seven heavens rather than on the '
                             "earth. The community's daily rhythm is therefore tied to "
                             "the Mi'raj. The Prophet ﷺ called the prayer the best of "
                             "deeds, and the Qur'an calls it a protection from shame and "
                             'wrong (29:45). Every believer who stands to pray touches, '
                             'five times a day, the gift of that night.\n'
                             '\n'
                             'Its third meaning is Jerusalem. Al-Aqsa is the first qibla, '
                             'the third sanctuary and the place of the prophets. The '
                             'journey ties the Muslim community to that city and to the '
                             'whole prophetic heritage. It is a spiritual and historical '
                             'bond, not a modern political claim; the two should not be '
                             'confused.',
                     ],
                 ],
        'text': [
                    'سُبۡحَٰنَ ٱلَّذِيٓ أَسۡرَىٰ بِعَبۡدِهِۦ لَيۡلٗا مِّنَ '
                        'ٱلۡمَسۡجِدِ ٱلۡحَرَامِ إِلَى ٱلۡمَسۡجِدِ ٱلۡأَقۡصَا ٱلَّذِي '
                        'بَٰرَكۡنَا حَوۡلَهُۥ لِنُرِيَهُۥ مِنۡ ءَايَٰتِنَآۚ إِنَّهُۥ '
                        'هُوَ ٱلسَّمِيعُ ٱلۡبَصِيرُ',
                    'Exalted is He who took His Servant by night from al-Masjid '
                        'al-Haram to al-Masjid al-Aqsa, whose surroundings We have '
                        'blessed, to show him of Our signs. Indeed, He is the Hearing, '
                        'the Seeing',
                    '17:1',
                    'The verse names the two sanctuaries and the purpose — to show '
                        'signs — but not the mount or the details; those come from the '
                        'hadith.',
                ],
        'hadith': [
                      'Fifty prayers were enjoined on my Ummah, and I kept asking '
                          'Allah to reduce them until He made them five, with the reward '
                          'of fifty.',
                      'Sahih Muslim 162 (the hadith of Isra and Mi’raj)',
                      'H — sahih',
                  ],
        'turn': 'Take the five prayers and map them onto the day: before sunrise, '
                    'afternoon, late afternoon, sunset and night. Then ask what the '
                    "Mi'raj claims about them: they are not a duty invented by scholars "
                    'but a gift brought back from the highest assembly. This week, pray '
                    'one prayer as if you had just received it on the night of the ascent '
                    '— slowly, with the meaning of the words in mind.',
        'slip': '**“The Mi’raj was only a dream, so it does not matter.”** The Qur’an '
                    'presents the journey as a sign and the hadith presents it as a real '
                    'event; the majority of scholars hold that it was bodily while awake. '
                    'Even if one adopts a spiritual reading, the theological content '
                    'stands: the honour of the Prophet ﷺ, the unity of the prophets and '
                    'the gift of the prayers. The mistake is to reduce the journey to a '
                    'metaphor and then lose the command that came with it.',
        'practice': 'For one week, pray the five prayers at their times and write a '
                        'single line after each: what you noticed, what distracted you, '
                        "what you are grateful for. Treat the week as a small Mi'raj.",
        'recap': [
                     'The Isra took the Prophet ﷺ from Makkah to Jerusalem; the '
                         'Mi’raj ascended through the heavens.',
                     'The Qur’an gives the fact and purpose; the hadith gives the '
                         'details.',
                     'He met the prophets and was given the five daily prayers.',
                     'Abu Bakr believed immediately and was called al-Siddiq.',
                     'The journey honours the Prophet ﷺ, ties the community to '
                         'Jerusalem and centres it on prayer.',
                 ],
        'check': [
                     [
                         'What does the Qur’an say about the Mi’raj, and what comes '
                             'only from the hadith?',
                         'The Qur’an gives the night journey, the two sanctuaries and '
                             'the purpose (17:1), and alludes to the vision in 53:1-18; '
                             'the Buraq, the gates of heaven, the meeting with the '
                             'prophets and the reduction of the prayers come from the '
                             'hadith.',
                     ],
                     [
                         'Why is Abu Bakr’s response important?',
                         'He believed without demanding a miracle, showing trust in '
                             'the Prophet ﷺ; his title al-Siddiq comes from that '
                             'confirmation.',
                     ],
                     [
                         'How does the Mi’raj connect to the daily prayer?',
                         'The five prayers were enjoined on that night, so the '
                             'community’s daily worship is the lasting gift of the '
                             'ascent.',
                     ],
                 ],
        'key_terms': [
                         [
                             'Isra',
                             'The night journey from al-Masjid al-Haram to al-Masjid '
                                 'al-Aqsa.',
                         ],
                         [
                             'Mi’raj',
                             'The ascent from Jerusalem through the heavens to the '
                                 'Sidrat al-Muntaha.',
                         ],
                         [
                             'Buraq',
                             'The white beast that carried the Prophet ﷺ on the night '
                                 'journey.',
                         ],
                         [
                             'Sidrat al-Muntaha',
                             'The lote tree at the boundary of the seventh heaven, '
                                 'marking the limit of created knowledge.',
                         ],
                         [
                             'al-Aqsa',
                             'The Farthest Mosque in Jerusalem, the first qibla and '
                                 'the third sanctuary.',
                         ],
                     ],
        'sources': [
                       {
                           'citation': 'Qur’an 17:1',
                           'kind': 'quran',
                           'grade': 'quran',
                           'url': '',
                           'note': 'The night journey and its purpose.',
                       },
                       {
                           'citation': 'Qur’an 53:1-18',
                           'kind': 'quran',
                           'grade': 'quran',
                           'url': '',
                           'note': 'The vision at the Sidrat al-Muntaha.',
                       },
                       {
                           'citation': 'Sahih al-Bukhari 3207',
                           'kind': 'hadith',
                           'grade': 'sahih',
                           'url': '',
                           'note': 'The hadith of the journey and the ascent.',
                       },
                       {
                           'citation': 'Sahih Muslim 162',
                           'kind': 'hadith',
                           'grade': 'sahih',
                           'url': '',
                           'note': 'The Buraq, the meeting with the prophets and the '
                                       'five prayers.',
                       },
                       {
                           'citation': 'Ibn Kathir, *Tafsir*, on 17:1; al-Tabari, '
                                           '*Tarikh*',
                           'kind': 'book',
                           'grade': 'scholarly',
                           'url': '',
                           'note': 'The classical discussion of the journey and the '
                                       'disagreement over its manner.',
                       },
                   ],
        'quiz': [
                    {
                        'text': 'Which two mosques are named in 17:1?',
                        'options': [
                                       'Al-Masjid al-Haram and al-Masjid al-Aqsa',
                                       'Al-Masjid al-Nabawi and al-Aqsa',
                                       'Quba and al-Aqsa',
                                       'Al-Haram and Quba',
                                   ],
                        'correct_index': 0,
                        'explanation': 'The verse names the Sacred Mosque in Makkah '
                                           'and the Farthest Mosque in Jerusalem.',
                        'section': 'The night journey',
                        'difficulty': 'easy',
                    },
                    {
                        'text': 'How many prayers were finally enjoined on the '
                                    'community?',
                        'options': [
                                       'Fifty',
                                       'Five',
                                       'Ten',
                                       'Three',
                                   ],
                        'correct_index': 1,
                        'explanation': 'Fifty were initially enjoined, but the '
                                           'Prophet ﷺ asked for reduction until five '
                                           'remained, with the reward of fifty.',
                        'section': 'The ascent',
                        'difficulty': 'easy',
                    },
                    {
                        'text': 'Why does the Qur’an call the journey a sign?',
                        'options': [
                                       'To prove the Prophet’s geography',
                                       'To show him the signs of his Lord and confirm '
                                           'his place in the prophetic line',
                                       'To announce the Hijra',
                                       'To command the conquest of Jerusalem',
                                   ],
                        'correct_index': 1,
                        'explanation': '17:1 states the purpose: “to show him some of '
                                           'Our signs”; the journey is a confirmation, '
                                           'not a geography lesson.',
                        'section': 'What the journey means',
                        'difficulty': 'medium',
                    },
                    {
                        'text': 'Why was Abu Bakr’s response significant?',
                        'options': [
                                       'He demanded a miracle',
                                       'He believed immediately, showing trust in the '
                                           'Prophet ﷺ and earning the title al-Siddiq',
                                       'He was present on the journey',
                                       'He rejected the story at first',
                                   ],
                        'correct_index': 1,
                        'explanation': 'Abu Bakr said that if the Prophet ﷺ said it, '
                                           'it was true; his confirmation is the reason '
                                           'for the title al-Siddiq.',
                        'section': 'The morning after',
                        'difficulty': 'medium',
                    },
                    {
                        'text': 'A Muslim says the Mi’raj proves that Jerusalem '
                                    'belongs to Muslims politically today. Which response '
                                    'is best?',
                        'options': [
                                       'The journey settles modern borders',
                                       'The journey establishes the sanctity of '
                                           'al-Aqsa and the bond with the prophets, not a '
                                           'modern territorial claim; politics is a '
                                           'separate question',
                                       'Jerusalem has no connection to Islam',
                                       'The journey was only a dream',
                                   ],
                        'correct_index': 1,
                        'explanation': 'The religious bond is real and ancient; '
                                           'deriving a modern political settlement from '
                                           'it is a separate, disputed question.',
                        'section': 'What the journey means',
                        'difficulty': 'hard',
                    },
                    {
                        'text': 'The details of the ascent come mainly from which '
                                    'type of source?',
                        'options': [
                                       'The Qur’an alone',
                                       'The hadith collections and the sirah, while '
                                           'the Qur’an gives the fact and purpose',
                                       'Byzantine chronicles',
                                       'Pre-Islamic poetry',
                                   ],
                        'correct_index': 1,
                        'explanation': 'The Qur’an names the journey and the vision; '
                                           'the Buraq, the gates and the meetings are '
                                           'hadith material.',
                        'section': 'The night journey',
                        'difficulty': 'hard',
                    },
                ],
    },

    'The Hijra': {
        'one_line': 'The plot, the cave, the road to Quba and the founding of the '
                        'Madinan community in 622 CE.',
        'objectives': [
                          'Explain the pledges of Aqaba and the decision to migrate.',
                          'Retell the night of departure and the stay in the cave of '
                              'Thawr.',
                          'Describe the arrival at Quba and Madinah and the '
                              'brotherhood.',
                          'Explain why the Hijra became the start of the Islamic '
                              'calendar.',
                      ],
        'hook': 'On the night Quraysh came to kill him, Ali slept in his bed. The '
                    'Prophet ﷺ and Abu Bakr walked out of Makkah on a road no one '
                    'expected. For three days they hid in a cave while riders searched '
                    'the hills. Then they rode north to a town that would become the '
                    'capital of a new kind of community.',
        'beats': [
                     [
                         'The road to Aqaba',
                         'The Hijra — the migration from Makkah to Yathrib — was '
                             'prepared over two years. In 621 CE twelve men from Yathrib '
                             'met the Prophet ﷺ at al-Aqaba, near Mina, and pledged to '
                             'worship Allah alone, avoid theft, fornication, infanticide '
                             "and slander, and obey the Prophet. He sent Mus'ab ibn Umayr "
                             "with them to teach the Qur'an, and his recitation won house "
                             'after house in a town worn out by the feuds of its two '
                             'tribes, the Aws and the Khazraj. The next year, in 622, '
                             'seventy-three men and two women came and pledged to protect '
                             'him as they would their own families. That second pledge, a '
                             'pledge of protection rather than belief alone, made the '
                             'migration possible.\n'
                             '\n'
                             'Quraysh learned of the plan. Their council met in the dar '
                             'al-nadwa, the assembly house where the clans settled public '
                             'business, and decided to kill him with one blow from every '
                             'clan, so that Banu Hashim could not avenge a single killer '
                             "and would have to accept blood-money. The Qur'an records "
                             "the plot: 'And when those who disbelieved plotted against "
                             'you to restrain you or kill you or evict you — they plot, '
                             "and Allah plots, and Allah is the best of planners' (8:30).\n"
                             '\n'
                             'On the night the blow was to fall, Ali ibn Abi Talib slept '
                             "in the Prophet's bed under his green cloak, so that "
                             'watchers at the door would see a covered figure and lose '
                             'their certainty. The Prophet ﷺ had already left with Abu '
                             'Bakr. Ali stayed behind to return the deposits that '
                             'Makkans, including men who were hunting him, had entrusted '
                             'to the Prophet ﷺ. It is a detail that says more about his '
                             'character than any battle: the man they called a liar was '
                             'the one they trusted with their valuables.',
                     ],
                     [
                         'The cave of Thawr',
                         'The two men did not take the main road north, the caravan '
                             'route that pursuers would watch first. They turned south '
                             'instead, to the cave of Thawr, and hid there for three days '
                             'while Makkah searched. Abdullah ibn Abi Bakr brought news, '
                             'Asma bint Abi Bakr brought food, and a shepherd, Amir ibn '
                             'Fuhayra, grazed his flock over their tracks to wipe the '
                             "footprints from the sand. The Qur'an remembers the scene: "
                             "'If you do not aid him — Allah has already aided him when "
                             'those who disbelieved had driven him out, when they were '
                             'two in the cave, when he said to his companion: Do not '
                             "grieve; indeed Allah is with us' (9:40).\n"
                             '\n'
                             "The famous spider's web and dove's nest woven across the "
                             "cave mouth are not in the Qur'an or the two Sahihs; they "
                             'are later sirah reports [T]. They may be true, but they '
                             'should be told as tradition. What is certain is the search: '
                             'Quraysh offered a hundred camels for the Prophet ﷺ, and '
                             'Suraqa ibn Malik rode after them. His horse sank into the '
                             'sand; he asked for safety, and the Prophet ﷺ promised him '
                             'the bracelets of Chosroes, the Persian king — a prophecy '
                             'fulfilled years later in Iraq, when Umar placed the royal '
                             "bracelets on Suraqa's wrists.\n"
                             '\n'
                             'With the guide Abdullah ibn Urayqit, a pagan Makkans '
                             'trusted for his knowledge of the desert, they took the '
                             'unfrequented coastal road north. The route was long and '
                             'hot, but it avoided the caravan roads where they would be '
                             'recognised.',
                     ],
                     [
                         'Quba and Madinah',
                         'They reached Quba, on the southern edge of the Yathrib '
                             "oasis, on 12 Rabi' al-Awwal 622 CE, a Monday, after a "
                             'journey of roughly four hundred kilometres. The Prophet ﷺ '
                             'stayed with Kulthum ibn al-Hidm and built the first mosque: '
                             "'a mosque founded on righteousness from the first day' "
                             '(9:108). It was a simple square of mud and stone, with a '
                             'roof of palm fronds and the trunks of palms for pillars — '
                             'worship given a fixed address before the community had '
                             'anything else. The first Friday prayer was held in the '
                             'valley of Ranuna on the way into the town.\n'
                             '\n'
                             'When he entered Madinah, as Yathrib was now called, the '
                             'people came out to meet him, singing and crowding every '
                             'rooftop. He rode Qaswa, his camel, and let it kneel where '
                             'it chose; the site belonged to two orphans, Sahl and '
                             'Suhayl, and he insisted on buying it for a price rather '
                             "than taking it as a gift. There he built the Prophet's "
                             'Mosque. The Ansar — the helpers of Madinah — opened their '
                             'homes to the Muhajirun, the migrants, and shared their '
                             "wealth with a generosity that the Qur'an would immortalise: "
                             "'They prefer them over themselves even though they were in "
                             "need' (59:9).\n"
                             '\n'
                             "The brotherhood (*mu'akhah*) formally paired each migrant "
                             'with a helper. Some pairs shared houses, land and income. '
                             'It was not a temporary charity; it was a social contract '
                             'that turned strangers into citizens.',
                     ],
                     [
                         'A new calendar, a new community',
                         'The Hijra was not an escape. It was the transfer of the '
                             'community from a persecuted minority to a self-governing '
                             'people with a mosque, a market, a court and a treaty. The '
                             "Qur'an praises those who emigrate: 'Whoever emigrates in "
                             'the way of Allah will find on the earth many refuge and '
                             "abundance' (4:100); 'And those who emigrated for Allah "
                             'after being oppressed — We will surely settle them in a '
                             "good place' (16:41).\n"
                             '\n'
                             'In 17 AH / 638 CE, Umar ibn al-Khattab established the '
                             'Hijri calendar, dating events from the year of the '
                             "migration rather than from the Prophet's birth or the first "
                             "revelation. The choice was deliberate: the community's "
                             'public life began at the Hijra, so the calendar begins '
                             'there too. It starts with Muharram of that year, although '
                             "the migration itself took place in Rabi' al-Awwal — the era "
                             'is anchored to the event, not to its final day. The year of '
                             "the Hijra, not the year of the Hijra's completion, is year "
                             'one.\n'
                             '\n'
                             'The Hijra also has an inner meaning. The Prophet ﷺ said: '
                             "'The emigrant is the one who abandons what Allah has "
                             "forbidden' (Sahih al-Bukhari 10; the same hadith appears "
                             'again in the Book of the Merits of the Ansar, no. 3905). '
                             'Every generation is asked to make the same move: away from '
                             'what is false, toward the community of faith.',
                     ],
                 ],
        'text': [
                    'إِلَّا تَنصُرُوهُ فَقَدۡ نَصَرَهُ ٱللَّهُ إِذۡ أَخۡرَجَهُ '
                        'ٱلَّذِينَ كَفَرُواْ ثَانِيَ ٱثۡنَيۡنِ إِذۡ هُمَا فِي ٱلۡغَارِ '
                        'إِذۡ يَقُولُ لِصَٰحِبِهِۦ لَا تَحۡزَنۡ إِنَّ ٱللَّهَ مَعَنَاۖ '
                        'فَأَنزَلَ ٱللَّهُ سَكِينَتَهُۥ عَلَيۡهِ وَأَيَّدَهُۥ بِجُنُودٖ '
                        'لَّمۡ تَرَوۡهَا وَجَعَلَ كَلِمَةَ ٱلَّذِينَ كَفَرُواْ '
                        'ٱلسُّفۡلَىٰۗ وَكَلِمَةُ ٱللَّهِ هِيَ ٱلۡعُلۡيَاۗ وَٱللَّهُ '
                        'عَزِيزٌ حَكِيمٌ',
                    'If you do not aid the Prophet - Allah has already aided him when '
                        'those who disbelieved had driven him out [of Makkah] as one of '
                        'two, when they were in the cave and he said to his companion, '
                        '"Do not grieve; indeed Allah is with us." And Allah sent down '
                        'his tranquillity upon him and supported him with angels you did '
                        'not see and made the word of those who disbelieved the lowest, '
                        'while the word of Allah - that is the highest. And Allah is '
                        'Exalted in Might and Wise',
                    '9:40',
                    'The verse names Abu Bakr only indirectly — “his companion” — but '
                        'the scene is the cave of Thawr, and the promise “Allah is with '
                        'us” is the hinge of the Hijra.',
                ],
        'hadith': [
                      'I was with the Prophet ﷺ in the cave, and I saw the feet of '
                          'the polytheists. I said: “O Messenger of Allah, if one of them '
                          'looks down, he will see us.” He said: “What do you think of '
                          'two, the third of whom is Allah?”',
                      'Sahih al-Bukhari, Book of the Virtues of the Companions (Abu '
                          'Bakr in the cave)',
                      'H — sahih',
                  ],
        'turn': 'Draw the map of the journey: Makkah, the cave of Thawr, the coastal '
                    'road, Quba, Madinah. Mark the three days in the cave and the first '
                    'mosque. Then write a paragraph on what the route shows about '
                    'strategy: the Prophet ﷺ did not go by the shortest road or the '
                    'obvious one. He planned, hid, used a guide and trusted Allah. The '
                    'Hijra is a model of tawakkul with a map.',
        'slip': '**“The Hijra was a flight from danger, so it was a defeat.”** The '
                    "Qur'an calls the migrants 'those who emigrated for Allah after being "
                    "oppressed' (16:41), and it promises them a good place. But the Hijra "
                    'was also a strategic transfer: it gave the community a base, a '
                    'mosque, a market and a treaty. The Prophet ﷺ left only after the '
                    'pledges of Aqaba made a host community possible. Flight without a '
                    'plan is not the Hijra; the Hijra is a move toward capacity.',
        'practice': 'Identify one habit or environment that weakens your faith, and '
                        'one community or habit that would strengthen it. Write a '
                        'seven-day plan to move from the first to the second, with one '
                        'concrete step each day.',
        'recap': [
                     'The pledges of Aqaba in 621 and 622 prepared a host community '
                         'in Yathrib.',
                     'Quraysh plotted to kill the Prophet ﷺ; Ali slept in his bed.',
                     'The Prophet ﷺ and Abu Bakr hid in the cave of Thawr for three '
                         'days.',
                     'They reached Quba and built the first mosque, then entered '
                         'Madinah.',
                     'Umar made the Hijra the start of the calendar in 17 AH.',
                 ],
        'check': [
                     [
                         'Why did the Prophet ﷺ leave Ali in his bed?',
                         'To return the deposits Makkans had entrusted to him and to '
                             'conceal the departure; Ali’s courage and honesty are part '
                             'of the story.',
                     ],
                     [
                         'Why is the cave of Thawr significant?',
                         'It was the three-day hiding place, the scene of 9:40, and '
                             'the proof that the Hijra was planned with care rather than '
                             'improvised.',
                     ],
                     [
                         'Why did Umar choose the Hijra as the start of the calendar?',
                         'Because it marks the founding of the community and its '
                             'public life, unlike the birth or the first revelation; the '
                             'calendar begins with Muharram of 622 CE.',
                     ],
                 ],
        'key_terms': [
                         [
                             'Hijra',
                             'The migration of the Prophet ﷺ and the Muslims from '
                                 'Makkah to Madinah in 622 CE.',
                         ],
                         [
                             'Muhajirun',
                             'The migrants who left Makkah for Madinah for the sake '
                                 'of their faith.',
                         ],
                         [
                             'Ansar',
                             'The helpers of Madinah who received the migrants and '
                                 'shared their wealth.',
                         ],
                         [
                             'Aqaba',
                             'The pass near Mina where the two pledges to the Prophet '
                                 'ﷺ were made in 621 and 622.',
                         ],
                         [
                             'Thawr',
                             'The cave south of Makkah where the Prophet ﷺ and Abu '
                                 'Bakr hid for three days.',
                         ],
                         [
                             'Quba',
                             'The village on the edge of Madinah where the first '
                                 'mosque was built.',
                         ],
                     ],
        'sources': [
                       {
                           'citation': 'Qur’an 9:40',
                           'kind': 'quran',
                           'grade': 'quran',
                           'url': '',
                           'note': 'The cave and the promise of divine support.',
                       },
                       {
                           'citation': 'Qur’an 4:100',
                           'kind': 'quran',
                           'grade': 'quran',
                           'url': '',
                           'note': 'The reward of emigration for Allah.',
                       },
                       {
                           'citation': 'Sahih al-Bukhari, Book of the Virtues of the '
                                           'Companions',
                           'kind': 'hadith',
                           'grade': 'sahih',
                           'url': '',
                           'note': 'Abu Bakr in the cave: “the third of whom is Allah”.',
                       },
                       {
                           'citation': 'Ibn Ishaq, *Sirat Rasul Allah*',
                           'kind': 'book',
                           'grade': 'scholarly',
                           'url': '',
                           'note': 'The pledges of Aqaba, the plot and the route.',
                       },
                       {
                           'citation': 'al-Tabari, *Tarikh al-Rusul wa al-Muluk*',
                           'kind': 'book',
                           'grade': 'scholarly',
                           'url': '',
                           'note': 'The chronology of the Hijra and the first year in '
                                       'Madinah.',
                       },
                   ],
        'quiz': [
                    {
                        'text': 'In which year did the Hijra take place?',
                        'options': [
                                       '610 CE',
                                       '622 CE',
                                       '630 CE',
                                       '632 CE',
                                   ],
                        'correct_index': 1,
                        'explanation': 'The migration to Madinah took place in 622 '
                                           'CE, the year from which the Hijri calendar '
                                           'counts.',
                        'section': 'Quba and Madinah',
                        'difficulty': 'easy',
                    },
                    {
                        'text': 'Which cave did the Prophet ﷺ and Abu Bakr hide in?',
                        'options': [
                                       'Hira',
                                       'Thawr',
                                       'Al-Arqam',
                                       'Quba',
                                   ],
                        'correct_index': 1,
                        'explanation': 'They hid in the cave of Thawr, south of '
                                           'Makkah, for three days; Hira was the cave of '
                                           'the first revelation.',
                        'section': 'The cave of Thawr',
                        'difficulty': 'easy',
                    },
                    {
                        'text': 'Why did the Prophet ﷺ choose Yathrib as the '
                                    'destination?',
                        'options': [
                                       'It was the nearest town',
                                       'The pledges of Aqaba had secured a host '
                                           'community there',
                                       'It was the capital of Byzantium',
                                       'He had family there',
                                   ],
                        'correct_index': 1,
                        'explanation': 'The two pledges of Aqaba made Madinah a place '
                                           'where the community could settle and be '
                                           'protected.',
                        'section': 'The road to Aqaba',
                        'difficulty': 'medium',
                    },
                    {
                        'text': 'What does 9:40 mean by “Allah is with us”?',
                        'options': [
                                       'Allah was physically in the cave',
                                       'Divine support was present in the most '
                                           'vulnerable moment, and the Prophet ﷺ did not '
                                           'need human aid to be saved',
                                       'Abu Bakr was the leader',
                                       'The Quraysh had converted',
                                   ],
                        'correct_index': 1,
                        'explanation': 'The verse rebukes those who thought the '
                                           'Prophet ﷺ needed their help: Allah had '
                                           'already aided him in the cave.',
                        'section': 'The cave of Thawr',
                        'difficulty': 'medium',
                    },
                    {
                        'text': 'A Muslim facing pressure considers leaving his '
                                    'country. What does the Hijra teach?',
                        'options': [
                                       'Migration is always forbidden',
                                       'Migration is a lawful strategy when it is '
                                           'planned, has a host community and serves the '
                                           'faith',
                                       'Migration is the only valid response',
                                       'Migration guarantees wealth',
                                   ],
                        'correct_index': 1,
                        'explanation': 'The Hijra was planned, had a host community '
                                           'and a purpose; it was not an improvised '
                                           'escape.',
                        'section': 'A new calendar, a new community',
                        'difficulty': 'hard',
                    },
                    {
                        'text': 'The spider and dove at the cave mouth — how should '
                                    'they be classified?',
                        'options': [
                                       'A verse of the Qur’an',
                                       'Later sirah reports, not in the Qur’an or the '
                                           'two Sahihs, to be told as tradition',
                                       'A sahih hadith in Muslim',
                                       'A Byzantine legend',
                                   ],
                        'correct_index': 1,
                        'explanation': 'The image is beloved in popular sirah but '
                                           'belongs to later reports; the Qur’an and the '
                                           'Sahihs give the cave and the promise.',
                        'section': 'The cave of Thawr',
                        'difficulty': 'hard',
                    },
                ],
    },

    'Building Madinah': {
        'one_line': 'The mosque, the brotherhood and the constitution that turned a '
                        'refuge into a city.',
        'objectives': [
                          'Describe the building of the Prophet’s Mosque and its '
                              'functions.',
                          'Explain the mu’akhah between the Muhajirun and the Ansar.',
                          'Summarise the main clauses of the Constitution of Madinah.',
                          'Show how the Prophet ﷺ led, judged and taught in the new '
                              'city.',
                      ],
        'hook': 'The first thing the Prophet ﷺ built in Madinah was not a palace or a '
                    'wall. It was a courtyard of palm trunks and mud brick, with a shaded '
                    'side for the homeless. Around that courtyard grew a market, a court, '
                    'a school and a constitution. The city was built from the centre '
                    'outward.',
        'beats': [
                     [
                         'The mosque at the centre',
                         "The Prophet's Mosque was built on the site he bought from "
                             'two orphan boys of Banu al-Najjar, who offered the land as '
                             'a gift; he insisted on paying for it. It was a square of '
                             'about sixty by seventy cubits, with walls of mud brick and '
                             'a roof of palm fronds supported by palm trunks. There was '
                             'no minaret and no marble; the floor was earth, and the roof '
                             'leaked when it rained. The Prophet ﷺ himself carried bricks '
                             'during the building, working beside the companions and '
                             'chanting work verses with them, so that the leader of the '
                             'new city was first its labourer.\n'
                             '\n'
                             'The mosque was never only a prayer hall. It was the council '
                             'chamber, the court, the treasury, the guesthouse and the '
                             'school. A shaded platform at the back, the *Suffa*, housed '
                             'the homeless and the students who had no family in Madinah; '
                             'Abu Hurayra was one of them. The Prophet ﷺ taught there, '
                             "the Qur'an was recited and memorised there, and delegations "
                             'were received there. Worship, governance and learning '
                             'shared one roof, which is why Muslims would later build '
                             'mosques as community centres rather than chapels.\n'
                             '\n'
                             'The call to prayer began in Madinah. The reports tell of '
                             "Abdullah ibn Zayd's dream of the adhan, confirmed by Umar's "
                             'similar dream, and Bilal was chosen as the first muezzin '
                             'because of his beautiful voice. In 2 AH the qibla changed '
                             "from Jerusalem to the Kaaba: 'Turn your face toward "
                             "al-Masjid al-Haram' (2:144). The Qur'an frames the change "
                             'as a test — that We might know who follows the Messenger '
                             'from who turns back on his heels — and calls the community '
                             "'a middle ummah' (2:143). The change was a declaration of "
                             'identity as much as a direction.',
                     ],
                     [
                         'Brothers by contract',
                         'The Ansar did not merely host the migrants; they shared '
                             'their property with them. The Prophet ﷺ established the '
                             "*mu'akhah*, a formal brotherhood pairing each Muhajir with "
                             'an Ansari. The pairs shared houses, land, tools and income, '
                             'and the bond was legally real: emigrants and helpers became '
                             "each other's allies in inheritance and protection, as the "
                             "Qur'an later stated, 'those who believed and emigrated and "
                             'strove with their wealth and their lives, and those who '
                             "gave shelter and aided — they are allies of one another' "
                             '(8:72). The Ansar offered to divide their palm groves; the '
                             'Prophet ﷺ said they should keep the land and share the '
                             'produce, a settlement that preserved both generosity and '
                             'livelihood.\n'
                             '\n'
                             "The Qur'an immortalises the attitude: 'They love those who "
                             'emigrated to them and find no resentment in their hearts '
                             'for what they were given, and they prefer them over '
                             "themselves even though they were in need' (59:9). The word "
                             'is *ithar* — preferring another over oneself. It is not a '
                             "natural virtue; it is a moral achievement, and the Qur'an "
                             'names it as the mark of the successful. Yet brotherhood did '
                             "not erase boundaries. The Qur'an still commanded believers "
                             'not to enter houses other than their own until they had '
                             'asked permission and greeted the household (24:27), so the '
                             'new unity honoured privacy rather than dissolving it.\n'
                             '\n'
                             'The brotherhood was not without tension. The Ansar were '
                             'many and the migrants were few; the distribution of later '
                             'spoils would provoke complaint, and the Prophet ﷺ had to '
                             'reassure them. But the principle held: the community was '
                             "not a host and guests; it was one body. 'The believers are "
                             "but brothers' (49:10) was a legal and social fact, not a "
                             "slogan, and the Qur'an binds both groups together in one "
                             "sentence of divine mercy, 'the Prophet and the Muhajirun "
                             "and the Ansar who followed him in the hour of difficulty' "
                             '(9:117).',
                     ],
                     [
                         'The constitution of Madinah',
                         'The *sahifa*, or Constitution of Madinah, is one of the '
                             'earliest surviving political documents of Islam. It was '
                             'written after the Hijra, probably in the first year, and it '
                             'bound the Muhajirun, the Ansar and the Jewish tribes of '
                             'Madinah — Banu Nadir, Banu Qurayza and Banu Qaynuqa — into '
                             'a single polity. It came to a town exhausted by generations '
                             'of feuding between Aws and Khazraj, and its first '
                             'achievement was to end the cycle of private vengeance.\n'
                             '\n'
                             'Its main clauses: the believers are one *ummah*; the Jews '
                             'keep their religion and their property; each group '
                             'contributes to the defence of the town; no one may make a '
                             "separate peace without the Prophet's consent; disputes are "
                             'referred to the Prophet ﷺ; the valley of Madinah is a '
                             'sanctuary; and the wronged must be helped. Each named group '
                             'also ransoms its own captives, so the obligations were '
                             'concrete and enforceable. The document does not make '
                             'everyone a Muslim. It makes them citizens with rights and '
                             'duties under a single arbiter — a plural city with one '
                             'covenant.\n'
                             '\n'
                             "The text survives in Ibn Ishaq's sirah and in Abu Ubayd's "
                             '*Kitab al-Amwal*. Some clauses are disputed by historians, '
                             'and the document may have grown over time as circumstances '
                             'changed [T]. But its core is recognised: a plural city with '
                             'a single arbiter and a shared defence. It is a model of '
                             'political realism and religious principle together, and it '
                             "shows that the Prophet's ﷺ authority was exercised through "
                             'written covenant, not only through charisma.',
                     ],
                     [
                         'The Prophet as leader, judge and teacher',
                         "The Prophet ﷺ governed by consultation. The Qur'an commands "
                             "him: 'And consult them in the matter' (3:159), and he did — "
                             'at Badr, at Uhud, at the Trench and at Hudaybiyyah. He '
                             'accepted advice that contradicted his own preference, as at '
                             'Badr when the companions advised him to move from the well. '
                             'He was accessible: people stopped him in the street, and he '
                             'reminded them that he was the servant of Allah and His '
                             'Messenger.\n'
                             '\n'
                             'He judged by the law and by equity. When a woman of Makhzum '
                             "stole, the clan tried to intercede; he said: 'Would you "
                             "intercede in one of the punishments of Allah?' Then he said "
                             'that if Fatima bint Muhammad stole, he would cut her hand '
                             '(Sahih Muslim 1688). The story is the charter of equality '
                             'before the law. His court sat in the mosque, and its rules '
                             '— that the claimant bears the burden of proof and the '
                             'accused the oath, that both parties sit as equals before '
                             'the judge — became the foundation of the Islamic judiciary.\n'
                             '\n'
                             'He also supervised the economy. He set aside an open market '
                             'for the Muslims in which no dues were charged and no stalls '
                             'fenced off [T], and he inspected trade himself, putting his '
                             'hand into a heap of grain that was dry on top and wet '
                             'beneath and warning that whoever deceives is not of his '
                             'community.\n'
                             '\n'
                             'He was also the teacher. The mosque was his classroom; the '
                             "Suffa was his seminary; the Qur'an was his curriculum. He "
                             'sent teachers to the tribes and wrote letters to kings. The '
                             'city he built was held together by worship, law and '
                             'knowledge — not by walls.',
                     ],
                 ],
        'text': [
                    'وَٱلَّذِينَ تَبَوَّءُو ٱلدَّارَ وَٱلۡإِيمَٰنَ مِن قَبۡلِهِمۡ '
                        'يُحِبُّونَ مَنۡ هَاجَرَ إِلَيۡهِمۡ وَلَا يَجِدُونَ فِي '
                        'صُدُورِهِمۡ حَاجَةٗ مِّمَّآ أُوتُواْ وَيُؤۡثِرُونَ عَلَىٰٓ '
                        'أَنفُسِهِمۡ وَلَوۡ كَانَ بِهِمۡ خَصَاصَةٞۚ وَمَن يُوقَ شُحَّ '
                        'نَفۡسِهِۦ فَأُوْلَـٰٓئِكَ هُمُ ٱلۡمُفۡلِحُونَ',
                    'And [also for] those who were settled in al-Madinah and '
                        '[adopted] the faith before them. They love those who emigrated '
                        'to them and find not any want in their breasts of what the '
                        'emigrants were given but give [them] preference over themselves, '
                        'even though they are in privation. And whoever is protected from '
                        'the stinginess of his soul - it is those who will be the '
                        'successful',
                    '59:9',
                    'The verse names the Ansar’s virtue as ithar — preferring another '
                        'over oneself — which is the social engine of the new city.',
                ],
        'hadith': [
                      'Whoever builds a mosque for Allah, Allah will build for him '
                          'the like of it in Paradise.',
                      'Sahih al-Bukhari 450',
                      'H — sahih',
                  ],
        'turn': 'Visit a mosque near you and list what it actually does: prayer, '
                    'teaching, funerals, meals, arbitration, shelter. Then compare it '
                    "with the Prophet's Mosque in Madinah. Which function is missing, and "
                    'which one could your community add without a new building? Write one '
                    'proposal for your local mosque committee.',
        'slip': '**“The Constitution of Madinah made everyone Muslim.”** It did not. '
                    'The Jews kept their religion and their property; the document '
                    'created a political alliance with rights and duties for all parties. '
                    'The Prophet ﷺ did not abolish religious difference by decree; he '
                    'regulated it by treaty. The mistake matters because it turns a '
                    'plural constitution into a forced conversion, which is the opposite '
                    'of the text.',
        'practice': 'Choose one public institution in your area — a school, a clinic, '
                        'a market, a mosque — and write three lines on how it could serve '
                        'the whole community, not only its own members. Then take one '
                        'small step toward that.',
        'recap': [
                     'The Prophet’s Mosque was a prayer hall, court, school and '
                         'guesthouse.',
                     'The mu’akhah paired each migrant with a helper and shared '
                         'property.',
                     'The Constitution of Madinah bound Muslims and Jews into one '
                         'polity with rights and duties.',
                     'The qibla change to the Kaaba in 2 AH marked the community’s '
                         'identity.',
                     'The Prophet ﷺ led by consultation, judged by equality and '
                         'taught in the mosque.',
                 ],
        'check': [
                     [
                         'Why did the Prophet ﷺ refuse to divide the Ansar’s palm '
                             'trees outright?',
                         'He wanted a partnership, not dependence: the Ansar kept the '
                             'land and shared the produce, so the migrants worked and the '
                             'hosts were not reduced to donors.',
                     ],
                     [
                         'What did the Constitution of Madinah establish?',
                         'One ummah of Muslims and Jews, mutual defence, arbitration '
                             'by the Prophet ﷺ, freedom of religion for the Jewish tribes '
                             'and the sanctity of the valley.',
                     ],
                     [
                         'How did the qibla change function as a declaration of '
                             'identity?',
                         'It distinguished the community from the older qibla of the '
                             'Jews and Christians and tied it to the House of Ibrahim in '
                             'Makkah.',
                     ],
                 ],
        'key_terms': [
                         [
                             'mu’akhah',
                             'The formal brotherhood between each Muhajir and an '
                                 'Ansari, involving shared property and mutual support.',
                         ],
                         [
                             'sahifa',
                             'The Constitution of Madinah, a written agreement among '
                                 'the Muslims and the Jewish tribes of the town.',
                         ],
                         [
                             'Suffa',
                             'The shaded platform of the Prophet’s Mosque used by '
                                 'homeless Muslims and students.',
                         ],
                         [
                             'qibla',
                             'The direction of prayer; it changed from Jerusalem to '
                                 'the Kaaba in 2 AH.',
                         ],
                         [
                             'Ansar',
                             'The Muslim helpers of Madinah who received the migrants.',
                         ],
                         [
                             'Muhajirun',
                             'The migrants from Makkah who settled in Madinah.',
                         ],
                     ],
        'sources': [
                       {
                           'citation': 'Qur’an 59:9',
                           'kind': 'quran',
                           'grade': 'quran',
                           'url': '',
                           'note': 'The Ansar’s ithar and the praise of the successful.',
                       },
                       {
                           'citation': 'Qur’an 2:144',
                           'kind': 'quran',
                           'grade': 'quran',
                           'url': '',
                           'note': 'The change of qibla to al-Masjid al-Haram.',
                       },
                       {
                           'citation': 'Sahih al-Bukhari 450',
                           'kind': 'hadith',
                           'grade': 'sahih',
                           'url': '',
                           'note': 'The reward of building a mosque.',
                       },
                       {
                           'citation': 'Ibn Ishaq, *Sirat Rasul Allah*',
                           'kind': 'book',
                           'grade': 'scholarly',
                           'url': '',
                           'note': 'The text of the Constitution of Madinah and the '
                                       'building of the mosque.',
                       },
                       {
                           'citation': 'Abu Ubayd, *Kitab al-Amwal*',
                           'kind': 'book',
                           'grade': 'scholarly',
                           'url': '',
                           'note': 'An independent transmission of the sahifa.',
                       },
                   ],
        'quiz': [
                    {
                        'text': 'Which direction was the qibla before it changed to '
                                    'the Kaaba?',
                        'options': [
                                       'Jerusalem',
                                       'Yemen',
                                       'Ta’if',
                                       'Damascus',
                                   ],
                        'correct_index': 0,
                        'explanation': 'The first qibla was al-Masjid al-Aqsa in '
                                           'Jerusalem; it changed to the Kaaba in 2 AH.',
                        'section': 'The mosque at the centre',
                        'difficulty': 'easy',
                    },
                    {
                        'text': 'What was the Suffa?',
                        'options': [
                                       'The treasury of the mosque',
                                       'The shaded platform for homeless Muslims and '
                                           'students',
                                       'The Prophet’s house',
                                       'The market of Madinah',
                                   ],
                        'correct_index': 1,
                        'explanation': 'The Suffa was the shaded area at the back of '
                                           'the mosque where the poor and the students '
                                           'lived and learned.',
                        'section': 'The mosque at the centre',
                        'difficulty': 'easy',
                    },
                    {
                        'text': 'Why is the Constitution of Madinah significant?',
                        'options': [
                                       'It made everyone Muslim',
                                       'It created a plural polity with one arbiter, '
                                           'mutual defence and religious freedom',
                                       'It abolished the Jewish tribes',
                                       'It was written after the conquest of Makkah',
                                   ],
                        'correct_index': 1,
                        'explanation': 'The sahifa bound Muslims and Jews into one '
                                           'polity with rights and duties, referring '
                                           'disputes to the Prophet ﷺ.',
                        'section': 'The constitution of Madinah',
                        'difficulty': 'medium',
                    },
                    {
                        'text': 'What does 59:9 praise?',
                        'options': [
                                       'Wealth',
                                       'Ithar — preferring others over oneself '
                                           'despite need',
                                       'Military strength',
                                       'Tribal lineage',
                                   ],
                        'correct_index': 1,
                        'explanation': 'The Ansar loved the migrants and preferred '
                                           'them over themselves even when they were in '
                                           'need.',
                        'section': 'Brothers by contract',
                        'difficulty': 'medium',
                    },
                    {
                        'text': 'A new Islamic centre is being planned. Which Madinan '
                                    'principle should shape the design first?',
                        'options': [
                                       'A large prayer hall only',
                                       'The mosque as a multi-purpose community '
                                           'centre: worship, teaching, shelter and '
                                           'arbitration',
                                       'A private building for the committee',
                                       'A monument to the founder',
                                   ],
                        'correct_index': 1,
                        'explanation': 'The Prophet’s Mosque served worship, '
                                           'education, judgement, shelter and '
                                           'hospitality; the design should follow that '
                                           'function.',
                        'section': 'The Prophet as leader, judge and teacher',
                        'difficulty': 'hard',
                    },
                    {
                        'text': 'The text of the Constitution of Madinah survives '
                                    'mainly through which sources?',
                        'options': [
                                       'The Qur’an and Sahih Muslim',
                                       'Ibn Ishaq’s sirah and Abu Ubayd’s *Kitab '
                                           'al-Amwal*',
                                       'Byzantine chronicles',
                                       'Pre-Islamic poetry',
                                   ],
                        'correct_index': 1,
                        'explanation': 'The document is preserved in the sirah and in '
                                           'Abu Ubayd’s collection; some clauses are '
                                           'debated by historians.',
                        'section': 'The constitution of Madinah',
                        'difficulty': 'hard',
                    },
                ],
    },

    'Badr': {
        'one_line': 'The first pitched battle of Islam: the caravan, the 313, the '
                        'wells, the duels, the Qur’anic verdict and the political '
                        'aftermath.',
        'objectives': [
                          'Explain why the Prophet ﷺ intercepted the Quraysh caravan '
                              'and how the two armies met at Badr.',
                          'Describe the battle’s tactics, duels and key deaths.',
                          'Read Qur’an 8:5-19, 8:17, 8:41 and 8:67 as the theological '
                              'commentary on the event.',
                          'Assess the treatment of the captives and Badr’s political '
                              'consequences.',
                      ],
        'hook': 'On 17 Ramadan 2 AH, about 313 Muslims faced roughly a thousand '
                    'Quraysh at the wells of Badr. They had two horses, seventy camels '
                    'and no supply line. The Prophet ﷺ prayed under a palm-branch hut '
                    'until his cloak fell from his shoulders. By sunset the balance of '
                    'power in Arabia had shifted.',
        'beats': [
                     [
                         'The caravan and the decision',
                         'In late 2 AH the Quraysh caravan under Abu Sufyan ibn Harb '
                             'was returning from Syria — forty men, about a thousand '
                             'camels and goods worth a fortune. The Muslims had a claim: '
                             'Quraysh had confiscated the property of the Muhajirun, the '
                             'emigrants driven out of Makkah, so the caravan carried '
                             "wealth seized from them. The Qur'an had given permission to "
                             'fight those who attacked them (22:39-40). The Prophet ﷺ '
                             'left Madinah on 12 Ramadan with about 313 men — some '
                             'reports say 314 or 317 — two horses, seventy camels and '
                             'eight swords, the men taking turns riding. The army was a '
                             'cross-section of the community: Muhajirun, and Ansar of the '
                             'Aws and Khazraj, young and old.\n'
                             '\n'
                             'Abu Sufyan sensed the danger, sent a scout to Makkah and '
                             'diverted the caravan to the coastal route, and it escaped. '
                             'Quraysh still marched: about a thousand men, a hundred '
                             'horses and seven hundred camels, commanded by Abu Jahl, '
                             'with the nobles of Banu Makhzum and Banu Umayya. They came '
                             'to protect their prestige as much as their goods; to return '
                             'without a fight would have shamed them before the tribes.\n'
                             '\n'
                             'At the wells of Badr, a stopping place on the Syrian trade '
                             "route, the Prophet ﷺ consulted his companions. Sa'd ibn "
                             "Mu'adh spoke for the Ansar: 'We believe in you and testify "
                             "that you are truthful... go where you wish.' The Prophet ﷺ "
                             "had the wells filled except one, cutting the enemy's water. "
                             'That night rain fell, hardening the ground for the Muslims '
                             'and muddying it for Quraysh (8:11).',
                     ],
                     [
                         'The battle',
                         'The fighting began on Friday, 17 Ramadan (13 March 624), '
                             'with the traditional duels: three Quraysh champions stepped '
                             'forward, and Hamza ibn Abd al-Muttalib killed Utba ibn '
                             "Rabi'a; Ali ibn Abi Talib killed al-Walid ibn Utba; Ubayda "
                             "ibn al-Harith wounded and was wounded by Shayba ibn Rabi'a, "
                             'whom Hamza and Ali then killed. The Quraysh line wavered, '
                             'and the Muslim charge broke it.\n'
                             '\n'
                             'The Prophet ﷺ spent the night in a hut of palm branches '
                             "with Abu Bakr, praying: 'O Allah, if this group is "
                             "destroyed, You will not be worshipped on earth.' He came "
                             'out with a handful of dust and threw it at the enemy; the '
                             "Qur'an would say: 'And you did not throw when you threw, "
                             "but Allah threw' (8:17). The angels are named in 8:9: 'I "
                             "will be with you, so strengthen those who believe.'\n"
                             '\n'
                             "Abu Jahl, the Prophet's fiercest opponent, was struck down "
                             "by Mu'adh ibn Amr and Mu'awwidh, and finished by Abdullah "
                             "ibn Mas'ud. Umayya ibn Khalaf, Bilal's former master, was "
                             'killed despite his pleas. By the end about seventy Quraysh '
                             'lay dead and about seventy were captured; fourteen Muslims '
                             'were martyred, six Muhajirun and eight Ansar. The Prophet ﷺ '
                             'ordered the dead buried in the field and returned to '
                             'Madinah with the captives and the spoils.',
                     ],
                     [
                         'The Qur’an on Badr',
                         "Surah al-Anfal is the Qur'an's commentary on the battle: "
                             'verses 8:5-19 narrate the campaign itself, from the '
                             'believers going out with a fifth of their number to the '
                             'angels, the rain and the dust that the Prophet ﷺ threw. The '
                             'surah begins with the dispute over the spoils and answers '
                             'it: the spoils belong to Allah and the Messenger (8:1), and '
                             'a fifth — the khums — is set aside for Allah, the '
                             'Messenger, the relatives, the orphans, the poor and the '
                             'traveller (8:41). It describes the Muslim force as few and '
                             "weak: 'And remember when you were few and oppressed in the "
                             "land' (8:26); 'Allah helped you at Badr when you were weak' "
                             '(3:123), a passage that continues with the promise of three '
                             'thousand, then five thousand, angels for the steadfast '
                             '(3:124-125) and ends with the purpose: that a faction of '
                             'the disbelievers be cut off or turned back in defeat '
                             '(3:127).\n'
                             '\n'
                             "The theological core is 8:17: 'And you did not kill them, "
                             'but Allah killed them. And you did not throw when you '
                             "threw, but Allah threw.' The verse does not deny the "
                             "Muslims' fighting; it relocates the victory in divine "
                             'action. The Muslims marched, dug, guarded and fought; Allah '
                             'gave the result. That is the balance the lesson must hold: '
                             'divine help and human responsibility, not one without the '
                             'other. Surah Al Imran draws the same lesson through 2:214: '
                             'no one enters Paradise without trials like those of earlier '
                             "communities, who were shaken until they cried, 'When is the "
                             "help of Allah?'\n"
                             '\n'
                             'The surah also warns against pride after victory. Badr was '
                             "a test as much as a gift: 'And Allah did not make it except "
                             "as good tidings and to reassure your hearts' (8:10). The "
                             'same community would be tested at Uhud a year later.',
                     ],
                     [
                         'Captives, ransom and the road to Uhud',
                         "About seventy captives were brought to Madinah. The Qur'an "
                             "addressed the Prophet ﷺ on the question of ransom: 'It is "
                             'not for a prophet to have captives until he has thoroughly '
                             "subdued the land' (8:67). The verse came after the decision "
                             'to accept ransom, and it warned against preferring worldly '
                             'gain to the discipline of war. The Prophet ﷺ released some '
                             'captives for a ransom of one to four thousand dirhams; the '
                             'poorest were released without payment, and the literate '
                             'among them were asked to teach ten Muslim children to write '
                             '— an early use of education as compensation.\n'
                             '\n'
                             "The treatment was not uniform. Al-Abbas, the Prophet's "
                             'uncle, ransomed himself; Zaynab sent the necklace of '
                             'Khadija for her husband Abu al-As, and the Prophet ﷺ '
                             'returned it. Some captives were executed for crimes '
                             'committed before the battle, including two men who had '
                             'tortured Muslims in Makkah. The reports are early but not '
                             'all equally strong; the general pattern is mercy within the '
                             'logic of war.\n'
                             '\n'
                             'Badr changed the politics of Arabia. Quraysh lost prestige '
                             'and several of its leaders; Madinah became a power that '
                             'treaties had to reckon with. The Jewish tribe of Banu '
                             'Qaynuqa was expelled from Madinah in 2 AH after a market '
                             'dispute and a breach of the pact. Quraysh vowed revenge, '
                             'and the road to Uhud was open.',
                     ],
                 ],
        'text': [
                    'فَلَمۡ تَقۡتُلُوهُمۡ وَلَٰكِنَّ ٱللَّهَ قَتَلَهُمۡۚ وَمَا '
                        'رَمَيۡتَ إِذۡ رَمَيۡتَ وَلَٰكِنَّ ٱللَّهَ رَمَىٰ وَلِيُبۡلِيَ '
                        'ٱلۡمُؤۡمِنِينَ مِنۡهُ بَلَآءً حَسَنًاۚ إِنَّ ٱللَّهَ سَمِيعٌ '
                        'عَلِيمٞ',
                    'And you did not kill them, but it was Allah who killed them. And '
                        'you threw not, [O Muhammad], when you threw, but it was Allah '
                        'who threw that He might test the believers with a good test. '
                        'Indeed, Allah is Hearing and Knowing',
                    '8:17',
                    'The verse neither denies the Muslims’ fighting nor credits it: '
                        'it relocates the victory in divine action without cancelling '
                        'human agency.',
                ],
        'hadith': [
                      'The Prophet ﷺ raised his hands on the day of Badr and said: “O '
                          'Allah, if this group is destroyed, You will not be worshipped '
                          'on earth.” He kept praying until Abu Bakr said: “O Messenger '
                          'of Allah, enough; Allah will fulfil His promise to you.”',
                      'Sahih Muslim 1763 (the supplication at Badr)',
                      'H — sahih',
                  ],
        'turn': 'Read 8:5-19 in one sitting and mark every verb the Muslims do and '
                    'every verb Allah does. Then write two columns: the human effort and '
                    'the divine help. The point is not to choose one column; it is to see '
                    'that Badr was won by both. Ask where your own community needs more '
                    "planning and where it needs more du'a.",
        'slip': '**“Badr proves that a small army always beats a large one.”** Badr '
                    'was a specific event with specific conditions: surprise, terrain, '
                    "water, morale and, above all, divine help. The Qur'an does not "
                    'promise the same result to every underdog; it promises help to those '
                    'who obey and prepare. The Muslims dug, chose the ground and held the '
                    'line. Reading Badr as a formula for victory without preparation is '
                    'the opposite of its lesson.',
        'practice': 'Take one project you have been postponing because the odds look '
                        "bad. Write the three preparations you can control, the one du'a "
                        'you will make, and the date you will start. Badr was planned '
                        'before it was won.',
        'recap': [
                     'Badr was fought on 17 Ramadan 2 AH, 13 March 624 CE.',
                     'About 313 Muslims faced roughly a thousand Quraysh at the wells.',
                     'The duels and the charge broke the Quraysh line; Abu Jahl and '
                         'Umayya were killed.',
                     '8:17 credits the victory to Allah without denying human action.',
                     'Seventy captives were ransomed, and Badr made Madinah a power.',
                 ],
        'check': [
                     [
                         'Why did the Prophet ﷺ have the wells filled except one?',
                         'To deny the Quraysh water and force them to fight on ground '
                             'of the Muslims’ choosing; it was a simple tactical decision '
                             'with strategic effect.',
                     ],
                     [
                         'What does 8:17 mean by “you did not throw”?',
                         'It relocates the decisive action to Allah without denying '
                             'the Prophet’s ﷺ act of throwing dust or the army’s '
                             'fighting; the victory is both human and divine.',
                     ],
                     [
                         'How did Badr change the political situation in Arabia?',
                         'Quraysh lost prestige and leaders, Madinah became a power '
                             'to reckon with, and the Jewish tribe of Banu Qaynuqa was '
                             'expelled after a breach of the pact.',
                     ],
                 ],
        'key_terms': [
                         [
                             'yawm al-furqan',
                             'The Day of Distinction, another name for Badr (8:41), '
                                 'because it separated the two communities.',
                         ],
                         [
                             '‘arish',
                             'The palm-branch hut where the Prophet ﷺ prayed during '
                                 'the battle.',
                         ],
                         [
                             'khums',
                             'The fifth of the spoils set aside for Allah, the '
                                 'Messenger, relatives, orphans, the poor and travellers '
                                 '(8:41).',
                         ],
                         [
                             'Ansar',
                             'The helpers of Madinah who formed the majority of the '
                                 'army at Badr.',
                         ],
                         [
                             'Muhajirun',
                             'The migrants from Makkah who fought at Badr.',
                         ],
                         [
                             'Banu Qaynuqa',
                             'A Jewish tribe of Madinah expelled in 2 AH after a '
                                 'market dispute and breach of the pact.',
                         ],
                     ],
        'sources': [
                       {
                           'citation': 'Qur’an 8:5-19',
                           'kind': 'quran',
                           'grade': 'quran',
                           'url': '',
                           'note': 'The Qur’anic narrative and theology of Badr.',
                       },
                       {
                           'citation': 'Qur’an 3:123-127',
                           'kind': 'quran',
                           'grade': 'quran',
                           'url': '',
                           'note': 'The reminder of divine help at Badr.',
                       },
                       {
                           'citation': 'Sahih Muslim 1763',
                           'kind': 'hadith',
                           'grade': 'sahih',
                           'url': '',
                           'note': 'The Prophet’s supplication under the hut.',
                       },
                       {
                           'citation': 'Ibn Ishaq, *Sirat Rasul Allah*',
                           'kind': 'book',
                           'grade': 'scholarly',
                           'url': '',
                           'note': 'The caravan, the consultation, the duels and the '
                                       'captives.',
                       },
                       {
                           'citation': 'al-Tabari, *Tarikh*; al-Waqidi, *Kitab '
                                           'al-Maghazi*',
                           'kind': 'book',
                           'grade': 'scholarly',
                           'url': '',
                           'note': 'Detailed battle reports; al-Waqidi is later and '
                                       'should be used with caution.',
                       },
                   ],
        'quiz': [
                    {
                        'text': 'How many Muslims fought at Badr, according to the '
                                    'best-known reports?',
                        'options': [
                                       'About 313',
                                       'About 700',
                                       'About 1,000',
                                       'About 3,000',
                                   ],
                        'correct_index': 0,
                        'explanation': 'The standard figure is about 313, though some '
                                           'reports say 314 or 317; Quraysh had about a '
                                           'thousand.',
                        'section': 'The caravan and the decision',
                        'difficulty': 'easy',
                    },
                    {
                        'text': 'On what date did Badr take place?',
                        'options': [
                                       '17 Ramadan 2 AH',
                                       '10 Shawwal 3 AH',
                                       '5 Shawwal 5 AH',
                                       '8 Ramadan 8 AH',
                                   ],
                        'correct_index': 0,
                        'explanation': 'Badr was fought on 17 Ramadan 2 AH, '
                                           'corresponding to 13 March 624 CE.',
                        'section': 'The battle',
                        'difficulty': 'easy',
                    },
                    {
                        'text': 'Why did the Prophet ﷺ have the wells filled except '
                                    'one?',
                        'options': [
                                       'To poison the water',
                                       'To deny Quraysh water and force them onto '
                                           'ground of the Muslims’ choosing',
                                       'To water the camels',
                                       'To mark the boundary of the Haram',
                                   ],
                        'correct_index': 1,
                        'explanation': 'Control of the wells shaped the battlefield: '
                                           'the Muslims camped by the remaining water and '
                                           'the Quraysh had to fight thirsty.',
                        'section': 'The caravan and the decision',
                        'difficulty': 'medium',
                    },
                    {
                        'text': 'What is the theological point of 8:17?',
                        'options': [
                                       'The Muslims did not fight',
                                       'Victory belongs to Allah without denying '
                                           'human action',
                                       'The angels fought alone',
                                       'The spoils belong to the soldiers',
                                   ],
                        'correct_index': 1,
                        'explanation': 'The verse says “you did not throw... but '
                                           'Allah threw”, crediting Allah while assuming '
                                           'the Muslims’ real action.',
                        'section': 'The Qur’an on Badr',
                        'difficulty': 'medium',
                    },
                    {
                        'text': 'A commander says: “We have du’a, so we do not need a '
                                    'plan.” Which lesson of Badr corrects him?',
                        'options': [
                                       'Du’a replaces planning',
                                       'The Prophet ﷺ prayed and also chose the '
                                           'wells, consulted and prepared',
                                       'Badr was won without any fighting',
                                       'The Muslims had superior numbers',
                                   ],
                        'correct_index': 1,
                        'explanation': 'Badr combined intense du’a with consultation, '
                                           'terrain, water control and discipline.',
                        'section': 'The Qur’an on Badr',
                        'difficulty': 'hard',
                    },
                    {
                        'text': 'The detailed reports of the duels and the captives’ '
                                    'ransoms come mainly from which sources?',
                        'options': [
                                       'The Qur’an alone',
                                       'Ibn Ishaq and later maghazi works, while the '
                                           'Qur’an gives the theological core',
                                       'Sahih al-Bukhari only',
                                       'Byzantine chronicles',
                                   ],
                        'correct_index': 1,
                        'explanation': 'The Qur’an comments on Badr theologically; '
                                           'the battle narrative comes from the sirah and '
                                           'maghazi literature, with later works needing '
                                           'more caution.',
                        'section': 'Captives, ransom and the road to Uhud',
                        'difficulty': 'hard',
                    },
                ],
    },

    'Uhud': {
        'one_line': 'The Quraysh revenge army, the archers’ fatal gap, Hamza’s '
                        'martyrdom and the Qur’an’s lessons on obedience and trial.',
        'objectives': [
                          'Explain the causes and course of the battle of Uhud.',
                          'Identify the tactical error of the archers and its '
                              'consequences.',
                          'Read 3:121-179 as the Qur’an’s commentary on defeat.',
                          'Assess the aftermath, including Hamra’ al-Asad and the '
                              'road to the Trench.',
                      ],
        'hook': 'The Prophet ﷺ placed fifty archers on a hill and told them: “Do not '
                    'leave this post, even if you see us being killed.” For most of the '
                    'battle they held. Then the Muslims broke through, the archers saw '
                    'the spoils, and the hill emptied. Khalid’s cavalry came round the '
                    'back. By afternoon the Prophet ﷺ was wounded and Hamza was dead.',
        'beats': [
                     [
                         'The revenge army',
                         'Quraysh did not accept Badr. The defeat a year earlier had '
                             'killed many of their chiefs and humiliated the custodians '
                             'of the Kaaba, and honour demanded a reckoning. In Shawwal 3 '
                             'AH (March 625) Abu Sufyan led an army of about three '
                             'thousand men, with seven hundred coats of mail and two '
                             'hundred horses, plus a body of women who marched with the '
                             'army to shame the men into fighting. The funds came partly '
                             'from the caravan that had escaped at Badr, which had been '
                             'traded in Syria with its profits dedicated to the war, and '
                             'the widows of the slain, Hind bint Utba above all, urged '
                             'revenge for their dead. The army camped near Uhud, in the '
                             'plain north of Madinah, where its cavalry could manoeuvre.\n'
                             '\n'
                             'The Prophet ﷺ consulted the companions. He preferred to '
                             'fight inside Madinah, where the women and children could be '
                             'protected, the houses would serve as cover, and the enemy '
                             'would have to fight in the streets with no room for '
                             'horsemen. The young men, many of whom had missed Badr and '
                             'longed for its reward, wanted to meet the enemy in the '
                             'open. He accepted their view, and the army marched out. On '
                             'the way, Abdullah ibn Ubayy, a chief of the Khazraj who had '
                             "expected to rule Madinah before the Prophet's ﷺ arrival, "
                             'withdrew with about three hundred men, a third of the '
                             'force, saying the Prophet ﷺ had listened to others and led '
                             'them out unprepared against cavalry. The Muslims were left '
                             'with about seven hundred.\n'
                             '\n'
                             'The Prophet ﷺ chose the slope of Uhud, with the mountain at '
                             'his back and the lava field in front, so the Quraysh '
                             'cavalry could not easily reach his rear. He placed the '
                             'archers on a small hill, Jabal al-Rumah, to guard the left '
                             'flank, and gave them a clear order: hold the position, '
                             'whatever happened, whether victory or defeat.',
                     ],
                     [
                         'The gap on the mountain',
                         'The battle began well. The Muslim line held, the Quraysh '
                             'wavered, and their standard-bearers fell one after another. '
                             'The archers on the hill saw their companions collecting '
                             'spoils and believed the fighting was over. Most of them '
                             'left the position, arguing among themselves whether the '
                             'order still stood; only a small remnant stayed. Khalid ibn '
                             'al-Walid, still a Quraysh commander, saw the gap and led '
                             'his cavalry round the flank. The Muslim rear collapsed, the '
                             'army was attacked from behind, and the rout began.\n'
                             '\n'
                             "Hamza ibn Abd al-Muttalib, the Prophet's uncle and one of "
                             'the strongest fighters, was killed by Wahshi ibn Harb, an '
                             'Abyssinian slave who had been promised his freedom for the '
                             "deed. Hind mutilated the body. Mus'ab ibn Umayr, the "
                             'standard-bearer, was killed; the standard fell, and the '
                             'rumour spread that the Prophet ﷺ had died. He was wounded '
                             'in the face by a stone or a link of mail; Talha ibn '
                             'Ubaydullah shielded him and lost the use of his hand, and a '
                             'group of companions, Abu Bakr, Umar, Ali, Zubayr and '
                             "others, carried him toward the mountain. The Qur'an recalls "
                             'that moment of flight: the believers were climbing and not '
                             'looking back at anyone, while the Messenger was calling '
                             'them from behind (3:153).\n'
                             '\n'
                             "The Qur'an answered the rumour: 'Muhammad is not but a "
                             'messenger; messengers have passed before him. If he died or '
                             "was killed, would you turn back on your heels?' (3:144). "
                             "The community's survival did not depend on one man, and the "
                             'believers regrouped around the Prophet ﷺ on the slope.',
                     ],
                     [
                         'The Qur’an on Uhud',
                         'Surah Al Imran treats Uhud as a lesson in obedience and '
                             'trial. It opens the passage with the morning deployment, '
                             'when the Prophet ﷺ left his household early to post the '
                             'believers at their stations (3:121), and recalls the '
                             "promise of reinforcement: 'Is it not sufficient for you "
                             'that your Lord should reinforce you with three thousand '
                             "angels sent down?' (3:124), raised to five thousand if they "
                             'held patient and mindful of God (3:125). It recalls the '
                             'promise of victory and the moment the Muslims lost courage '
                             "and disputed the order: 'And Allah had certainly fulfilled "
                             'His promise to you when you were killing them by His '
                             'permission, until you lost courage and disputed about the '
                             "matter and disobeyed after He had shown you what you love' "
                             '(3:152). The fault was not the desire for spoils alone; it '
                             'was the abandonment of a clear command.\n'
                             '\n'
                             'The surah also refuses to treat defeat as divine rejection: '
                             "'If a wound should touch you, there has already touched the "
                             'opposing people a similar wound. And such days We alternate '
                             "among the people' (3:140). When the Muslims asked how this "
                             "could happen after Badr, the answer was direct: 'Say: it is "
                             "from yourselves' (3:165). Trial is part of the pattern; it "
                             'tests the hypocrites and purifies the believers, separating '
                             "the evil from the good (3:179). 'Do you think you will "
                             'enter Paradise while Allah has not yet made evident those '
                             "who strive among you?' (3:142).\n"
                             '\n'
                             "The martyrs are not dead: 'And do not think of those who "
                             'were killed in the way of Allah as dead. Rather, they are '
                             "alive with their Lord, receiving provision' (3:169). The "
                             'Prophet ﷺ is described as gentle with his companions after '
                             "their error, 'lenient with them' by mercy from Allah "
                             '(3:159), and the chapter ends with the promise of help to '
                             'those who are patient and righteous.',
                     ],
                     [
                         'After the battle',
                         'Seventy Muslims were martyred at Uhud, including Hamza, '
                             "Mus'ab ibn Umayr, Abdullah ibn Jahsh, Anas ibn al-Nadr and "
                             'Hanzala al-Ghasil. The Prophet ﷺ buried them in the field '
                             'without washing, sometimes laying two together in one grave '
                             '[T], and he grieved for Hamza deeply. Hanzala is remembered '
                             "as 'the washed one' because, as reports say, he fell in a "
                             'state requiring the major wash and was washed by the angels '
                             '[T]. The Quraysh did not follow up their victory; Abu '
                             'Sufyan withdrew toward Makkah, and the Muslims buried their '
                             'dead and tended the wounded.\n'
                             '\n'
                             'The next day the Prophet ﷺ called the companions to pursue '
                             "the enemy to Hamra' al-Asad, about eight miles out, despite "
                             "their wounds. The Qur'an praises those 'who responded to "
                             "Allah and the Messenger after the wound had touched them' "
                             '(3:172), who, when told that the enemy had gathered against '
                             "them, answered: 'Sufficient for us is Allah, and He is the "
                             "best disposer of affairs' (3:173), and returned with favour "
                             'and bounty, no harm having touched them (3:174). The '
                             'display of resolve prevented Quraysh from turning a '
                             'battlefield win into a strategic victory.\n'
                             '\n'
                             "Uhud changed the community's internal politics. The "
                             'withdrawal of Ibn Ubayy exposed the hypocrites, and the '
                             "Qur'an's analysis of their excuses (3:167-168) shaped the "
                             "community's understanding of loyalty. The following year "
                             'the Jewish tribe of Banu Nadir was expelled after a plot '
                             'against the Prophet ﷺ, and in 5 AH the confederates '
                             'gathered for the Trench. Uhud was not the end; it was a '
                             'hard school.',
                     ],
                 ],
        'text': [
                    'وَمَا مُحَمَّدٌ إِلَّا رَسُولٞ قَدۡ خَلَتۡ مِن قَبۡلِهِ '
                        'ٱلرُّسُلُۚ أَفَإِيْن مَّاتَ أَوۡ قُتِلَ ٱنقَلَبۡتُمۡ عَلَىٰٓ '
                        'أَعۡقَٰبِكُمۡۚ وَمَن يَنقَلِبۡ عَلَىٰ عَقِبَيۡهِ فَلَن يَضُرَّ '
                        'ٱللَّهَ شَيۡـٔٗاۚ وَسَيَجۡزِي ٱللَّهُ ٱلشَّـٰكِرِينَ',
                    'Muhammad is not but a messenger. [Other] messengers have passed '
                        'on before him. So if he was to die or be killed, would you turn '
                        'back on your heels [to unbelief]? And he who turns back on his '
                        'heels will never harm Allah at all; but Allah will reward the '
                        'grateful',
                    '3:144',
                    'The verse was revealed when the rumour of the Prophet’s death '
                        'spread; it separates the messenger from the message.',
                ],
        'hadith': [
                      'No one who enters Paradise would like to return to the world, '
                          'except the martyr who wishes to return and be killed ten times '
                          'for what he has received of honour.',
                      'Sahih al-Bukhari 2795',
                      'H — sahih',
                  ],
        'turn': 'Read the order to the archers and the moment they left the hill. '
                    'Then write about a time you abandoned a clear instruction because '
                    'the immediate reward looked better. What was the cost? The point is '
                    'not to relive guilt; it is to learn that discipline is a form of '
                    'trust, and that a small gap can lose a large battle.',
        'slip': '**“Uhud was a defeat, so the Muslims must have been wrong.”** Uhud '
                    'was a battlefield setback, not a refutation of the message. The '
                    "Qur'an explains it as a test, names the archers’ disobedience and "
                    'the hypocrites’ withdrawal, and still calls the martyrs alive. The '
                    'Prophet ﷺ was wounded and the community survived. Reading history as '
                    'a simple success test is bad theology and bad history.',
        'practice': 'Choose one small command you have been treating as optional — in '
                        'prayer, work or family. Keep it exactly for seven days and note '
                        'what changes. Uhud began with a small gap.',
        'recap': [
                     'Uhud was fought in Shawwal 3 AH, March 625 CE.',
                     'Quraysh brought about three thousand men; Ibn Ubayy withdrew '
                         'with three hundred Muslims.',
                     'The archers left their hill, Khalid’s cavalry turned the flank, '
                         'and the Muslims were routed.',
                     'Hamza was killed and the Prophet ﷺ was wounded; 3:144 answered '
                         'the rumour of his death.',
                     'Seventy Muslims were martyred, but Quraysh failed to follow up '
                         'and the community recovered.',
                 ],
        'check': [
                     [
                         'Why was the archers’ hill so important?',
                         'It guarded the left flank and the rear; when the archers '
                             'left, Khalid’s cavalry could ride round the mountain and '
                             'attack the Muslims from behind.',
                     ],
                     [
                         'What does 3:144 say about the rumour of the Prophet’s death?',
                         'It reminds the believers that Muhammad ﷺ is a messenger who '
                             'will die like those before him, and that faith is not '
                             'dependent on his survival.',
                     ],
                     [
                         'How did the Muslims recover after Uhud?',
                         'They buried the martyrs, pursued the enemy to Hamra’ '
                             'al-Asad the next day, and reasserted their resolve; Quraysh '
                             'withdrew without a strategic gain.',
                     ],
                 ],
        'key_terms': [
                         [
                             'Uhud',
                             'The mountain north of Madinah where the battle of 3 AH '
                                 'was fought.',
                         ],
                         [
                             'Jabal al-Rumah',
                             'The hill where the archers were posted to guard the '
                                 'Muslim flank.',
                         ],
                         [
                             'Hamza',
                             'The Prophet’s uncle and the “master of the martyrs”, '
                                 'killed at Uhud.',
                         ],
                         [
                             'Hamra’ al-Asad',
                             'The place to which the Muslims pursued Quraysh the day '
                                 'after Uhud.',
                         ],
                         [
                             'shura',
                             'Consultation; the Prophet ﷺ consulted the companions '
                                 'before choosing to fight outside Madinah.',
                         ],
                     ],
        'sources': [
                       {
                           'citation': 'Qur’an 3:121-179',
                           'kind': 'quran',
                           'grade': 'quran',
                           'url': '',
                           'note': 'The Qur’anic commentary on Uhud.',
                       },
                       {
                           'citation': 'Qur’an 3:144',
                           'kind': 'quran',
                           'grade': 'quran',
                           'url': '',
                           'note': 'The answer to the rumour of the Prophet’s death.',
                       },
                       {
                           'citation': 'Sahih al-Bukhari 2795',
                           'kind': 'hadith',
                           'grade': 'sahih',
                           'url': '',
                           'note': 'The martyr’s wish to return to the world.',
                       },
                       {
                           'citation': 'Ibn Ishaq, *Sirat Rasul Allah*',
                           'kind': 'book',
                           'grade': 'scholarly',
                           'url': '',
                           'note': 'The order to the archers, the battle and the '
                                       'martyrs.',
                       },
                       {
                           'citation': 'al-Tabari, *Tarikh*',
                           'kind': 'book',
                           'grade': 'scholarly',
                           'url': '',
                           'note': 'The chronology and the aftermath of Uhud.',
                       },
                   ],
        'quiz': [
                    {
                        'text': 'In which year was the battle of Uhud fought?',
                        'options': [
                                       '2 AH',
                                       '3 AH',
                                       '5 AH',
                                       '8 AH',
                                   ],
                        'correct_index': 1,
                        'explanation': 'Uhud was fought in Shawwal 3 AH, March 625 '
                                           'CE, a year after Badr.',
                        'section': 'The revenge army',
                        'difficulty': 'easy',
                    },
                    {
                        'text': 'Where did the Prophet ﷺ post the archers?',
                        'options': [
                                       'On Jabal al-Rumah',
                                       'Inside the mosque',
                                       'At the well of Badr',
                                       'On Mount Arafat',
                                   ],
                        'correct_index': 0,
                        'explanation': 'The archers were placed on the small hill of '
                                           'Jabal al-Rumah to guard the left flank.',
                        'section': 'The gap on the mountain',
                        'difficulty': 'easy',
                    },
                    {
                        'text': 'Why did the Muslim line collapse at Uhud?',
                        'options': [
                                       'The Muslims had no weapons',
                                       'Most archers left their post for the spoils, '
                                           'and Khalid’s cavalry turned the flank',
                                       'The Prophet ﷺ ordered a retreat',
                                       'Quraysh had elephants',
                                   ],
                        'correct_index': 1,
                        'explanation': 'The archers’ departure opened the flank; '
                                           'Khalid rode round and attacked the Muslims '
                                           'from behind.',
                        'section': 'The gap on the mountain',
                        'difficulty': 'medium',
                    },
                    {
                        'text': 'What does 3:140 say about defeat?',
                        'options': [
                                       'Defeat proves Allah has abandoned the believers',
                                       'Days of victory and defeat alternate among '
                                           'people as a test',
                                       'The Muslims should never fight again',
                                       'Only the hypocrites are tested',
                                   ],
                        'correct_index': 1,
                        'explanation': 'The verse says such days are alternated among '
                                           'people so that Allah may test and purify the '
                                           'believers.',
                        'section': 'The Qur’an on Uhud',
                        'difficulty': 'medium',
                    },
                    {
                        'text': 'A leader gives a clear order, but a subordinate sees '
                                    'a chance for a quick gain. Which lesson of Uhud '
                                    'applies?',
                        'options': [
                                       'Take the gain; orders are advisory',
                                       'Discipline matters more than immediate '
                                           'spoils; a small gap can lose the battle',
                                       'Retreat immediately',
                                       'Blame the leader afterwards',
                                   ],
                        'correct_index': 1,
                        'explanation': 'The archers’ pursuit of spoils opened the '
                                           'flank; the lesson is the cost of abandoning a '
                                           'clear command.',
                        'section': 'The gap on the mountain',
                        'difficulty': 'hard',
                    },
                    {
                        'text': 'The detailed narrative of the archers and Hamza’s '
                                    'death comes mainly from which sources?',
                        'options': [
                                       'The Qur’an alone',
                                       'The sirah and maghazi reports, with the '
                                           'Qur’an giving the theological verdict',
                                       'Sahih Muslim only',
                                       'Pre-Islamic poetry',
                                   ],
                        'correct_index': 1,
                        'explanation': 'The Qur’an comments on Uhud; the sequence of '
                                           'events comes from Ibn Ishaq, al-Tabari and '
                                           'the maghazi tradition.',
                        'section': 'After the battle',
                        'difficulty': 'hard',
                    },
                ],
    },

    'The Trench': {
        'one_line': 'The confederate siege of Madinah in 5 AH, the trench of Salman '
                        'al-Farisi, the wind that scattered the armies and the breach of '
                        'Banu Qurayza.',
        'objectives': [
                          'Explain how the confederate coalition was assembled and '
                              'why it marched on Madinah.',
                          'Describe the digging of the trench and the conditions of '
                              'the siege.',
                          'Read 33:9-27 as the Qur’an’s account of the wind and the '
                              'believers’ response.',
                          'Assess the breach and punishment of Banu Qurayza with '
                              'attention to the sources.',
                      ],
        'hook': 'Ten thousand men came against Madinah in 5 AH. The Muslims had no '
                    'cavalry to match them and no wall around the town. A Persian '
                    'companion named Salman suggested digging a trench across the open '
                    'northern approach. For about a month the confederates camped on the '
                    'other side of a ditch, until cold, hunger and a violent wind broke '
                    'them apart.',
        'beats': [
                     [
                         'The coalition',
                         'In Shawwal 5 AH (April 627) the Quraysh assembled a '
                             'coalition against Madinah. Abu Sufyan led about four '
                             'thousand men from Makkah; the tribes of Ghatafan — Fazara, '
                             "Ashja' and Murra — brought several thousand more under "
                             'Uyayna ibn Hisn. The Jewish leaders expelled from Madinah, '
                             'Huyayy ibn Akhtab and Sallam ibn Abi al-Huqayq, travelled '
                             'between the camps urging the tribes to attack and promising '
                             'the support of Banu Qurayza. The total is usually given as '
                             'ten thousand, the largest force ever raised against the '
                             'city; the sura revealed about these events is named '
                             "al-Ahzab, 'the Confederates', after this alliance.\n"
                             '\n'
                             "The Qur'an describes the danger: 'When they came upon you "
                             'from above you and from below you, and when the eyes grew '
                             'wild and the hearts reached the throats, and you were '
                             "assuming about Allah various assumptions' (33:10). The "
                             "Muslims were about three thousand. Madinah's orchards and "
                             'forts covered the southern and eastern approaches, but the '
                             'northern side was open ground where enemy cavalry could '
                             "ride, and the coalition's planners knew it.\n"
                             '\n'
                             'The Prophet ﷺ consulted the companions. Salman al-Farisi, a '
                             'Persian who knew the siege warfare of his homeland, '
                             'proposed digging a trench across that open side. The idea '
                             'was adopted. It was a foreign technique, unknown in Arab '
                             'warfare, and the lesson begins there: the community took '
                             'good counsel from a non-Arab convert, and the Prophet ﷺ '
                             'accepted sound advice regardless of its source.',
                     ],
                     [
                         'The trench',
                         'The Muslims dug the trench across the northern approach, '
                             "with the mountain of Sal' at their backs and the fortified "
                             'houses of Madinah behind them. The work was hard: the '
                             'ground was stony, the weather cold, and food scarce. The '
                             'reports describe the companions tying stones to their '
                             'bellies against hunger [T], and the Prophet ﷺ working '
                             'alongside them, carrying earth and encouraging them with '
                             'promises of the conquest of Persia and Byzantium. Groups of '
                             'ten are said to have been allotted fixed stretches, and '
                             'verses were chanted to keep the digging in rhythm [T].\n'
                             '\n'
                             'The women and children were moved to the stronger forts, '
                             "including the fort of Fari', where Safiyya bint Abd "
                             'al-Muttalib is said to have killed an enemy scout with a '
                             "tent pole [T]. The Prophet ﷺ set guards and prayed: 'O "
                             'Allah, Revealer of the Book, Swift in reckoning, defeat the '
                             "confederates; O Allah, defeat them and shake them' (Sahih "
                             'Muslim 1742). The prayer and the digging belong together: '
                             'he worked by day and called on Allah by night.\n'
                             '\n'
                             'The trench was not a miracle. It was engineering, '
                             'intelligence and labour. The Muslims could not match the '
                             'confederates in numbers or horses, so they changed the '
                             'ground: cavalry, the arm that normally decided desert '
                             'battles, was neutralised by a ditch. That is the first '
                             'lesson of the Trench: faith does not replace planning; it '
                             'motivates it.',
                     ],
                     [
                         'The siege and the wind',
                         'The confederates arrived and found the ditch. Their horses '
                             'could not cross; a few riders found a narrow point and '
                             'crossed, including Amr ibn Abd Wudd, a champion of Quraysh, '
                             'who challenged the Muslims to duel. Ali ibn Abi Talib '
                             'accepted and killed him; the rest fled back. For about '
                             'twenty-seven days the armies faced each other across the '
                             'trench. Arrows flew, stones were thrown, and the cold and '
                             "hunger wore down both sides. The Qur'an says the believers "
                             "were 'shaken with a severe shaking' (33:11), while the "
                             'hypocrites asked leave to go home, claiming their houses '
                             'were exposed when they were not (33:13).\n'
                             '\n'
                             'Then the weather turned. A violent wind tore the '
                             "confederates' tents, scattered their fires and filled their "
                             "eyes with dust. The Qur'an calls it an army they could not "
                             "see: 'And We sent against them a wind and forces you did "
                             "not see' (33:9). Allah, the sura adds, repelled the "
                             "disbelievers 'in their rage; they gained no good', and "
                             'spared the believers the fighting (33:25). Abu Sufyan '
                             'ordered the withdrawal; the coalition dissolved into its '
                             'tribes, each anxious to get home. An alliance held together '
                             'by the hope of spoils fell apart once the spoils were gone.\n'
                             '\n'
                             "The believers' response is the model: 'And when the "
                             'believers saw the confederates, they said: This is what '
                             'Allah and His Messenger had promised us, and Allah and His '
                             'Messenger spoke the truth. And it only increased them in '
                             "faith and submission' (33:22). The siege became evidence "
                             'for their trust, not a reason to doubt. That is the unity '
                             'the event teaches: one ditch, one prayer, one community.',
                     ],
                     [
                         'Banu Qurayza and the lessons',
                         'Banu Qurayza had a pact with the Prophet ﷺ. During the '
                             "siege, Huyayy ibn Akhtab persuaded their chief Ka'b ibn "
                             'Asad to break it and to allow the confederates into their '
                             'quarter. The Prophet ﷺ sent envoys to verify; the tribe '
                             'confirmed the breach. The Muslims had to guard against an '
                             'attack from inside the town while facing the coalition '
                             'outside, which is why the siege pressed so hard on them. '
                             "The sura distinguishes those who were 'held back' from the "
                             "fight by the believers' order from those who lied to Allah "
                             "and His Messenger (33:38), and it closes the Prophet's "
                             "account with the declaration that Muhammad ﷺ 'is not the "
                             'father of any of your men, but the Messenger of Allah and '
                             "the Seal of the Prophets' (33:40): the community followed "
                             "him for Allah's sake, not by blood.\n"
                             '\n'
                             'After the confederates withdrew, the Prophet ﷺ marched '
                             "against Banu Qurayza. They surrendered and asked that Sa'd "
                             "ibn Mu'adh, their ally from the Aws, judge them. Sa'd, "
                             'wounded at the Trench, ruled according to their own law: '
                             'the fighting men were executed, and the women and children '
                             "were taken captive. The Prophet ﷺ said: 'You have judged by "
                             "the judgement of Allah' (al-Bukhari, Book of Maghazi). The "
                             'reports give between four hundred and nine hundred men; the '
                             'numbers vary.\n'
                             '\n'
                             "The Qur'an refers to the affair in 33:26-27, and it also "
                             'turns on the agitators within Madinah: the hypocrites and '
                             "'those in whose hearts is disease' are warned to desist or "
                             'be seized and struck (33:60-62), a pattern that became '
                             "Allah's established way. The episode is one of the most "
                             'debated in the sirah. It followed a breach of a treaty in '
                             "the middle of a siege that threatened the community's "
                             "existence. Historians note the role of Sa'd, the tribal law "
                             'and the political context; the lesson is not to glory in '
                             'punishment but to understand the cost of betrayal in a '
                             'siege.',
                     ],
                 ],
        'text': [
                    'وَلَمَّا رَءَا ٱلۡمُؤۡمِنُونَ ٱلۡأَحۡزَابَ قَالُواْ هَٰذَا مَا '
                        'وَعَدَنَا ٱللَّهُ وَرَسُولُهُۥ وَصَدَقَ ٱللَّهُ وَرَسُولُهُۥۚ '
                        'وَمَا زَادَهُمۡ إِلَّآ إِيمَٰنٗا وَتَسۡلِيمٗا',
                    'And when the believers saw the companies, they said, "This is '
                        'what Allah and His Messenger had promised us, and Allah and His '
                        'Messenger spoke the truth." And it increased them only in faith '
                        'and acceptance',
                    '33:22',
                    'The verse is the opposite of panic: the believers recognised the '
                        'siege as the promised trial and it increased them.',
                ],
        'hadith': [
                      'O Allah, Revealer of the Book, Swift in reckoning, defeat the '
                          'confederates. O Allah, defeat them and shake them.',
                      'Sahih Muslim 1742',
                      'H — sahih',
                  ],
        'turn': 'List the resources the Muslims lacked at the Trench and the '
                    'resources they used: terrain, counsel, engineering, intelligence, '
                    "patience, du'a. Then apply the list to one problem you face. Which "
                    'resource have you ignored because it seemed too ordinary? The trench '
                    'was ordinary; the wind was not.',
        'slip': '**“The Muslims won the Trench by a miracle, so they did nothing.”** '
                    'The wind was a divine intervention, but it came after the Muslims '
                    'dug a trench, guarded the gap, endured hunger and refused to '
                    "surrender. The Qur'an names both the wind and the believers' "
                    'steadfastness. The mistake turns a story of hard work and trust into '
                    'a story of passivity.',
        'practice': 'Identify one recurring problem in your community — a debt, a '
                        'dispute, a failing project. Write the “trench” you could dig: '
                        'the ordinary, unglamorous step that changes the ground. Do the '
                        'first part of it this week.',
        'recap': [
                     'The Trench was fought in Shawwal 5 AH, April 627 CE.',
                     'A confederation of about ten thousand faced about three '
                         'thousand Muslims.',
                     'Salman al-Farisi suggested the trench; it neutralised the '
                         'cavalry.',
                     'A wind scattered the confederates after about a month.',
                     'Banu Qurayza broke their pact and were judged by Sa’d ibn '
                         'Mu’adh according to their law.',
                 ],
        'check': [
                     [
                         'Who suggested the trench, and why does his identity matter?',
                         'Salman al-Farisi, a Persian convert; it shows the community '
                             'taking good counsel from a non-Arab and using a foreign '
                             'military technique.',
                     ],
                     [
                         'What does 33:22 say about the believers’ response to the '
                             'siege?',
                         'They recognised it as the trial Allah and His Messenger had '
                             'promised, affirmed that the promise was true, and increased '
                             'in faith and submission.',
                     ],
                     [
                         'Why is the punishment of Banu Qurayza a contested episode?',
                         'Because it followed their breach of a treaty during a '
                             'siege, was judged by their ally Sa’d ibn Mu’adh according '
                             'to their law, and the reports differ on the numbers and '
                             'details; historians weigh the political context and the '
                             'sources.',
                     ],
                 ],
        'key_terms': [
                         [
                             'khandaq',
                             'The trench dug on the northern approach to Madinah in 5 '
                                 'AH.',
                         ],
                         [
                             'ahzab',
                             'The confederates, the coalition of Quraysh and the '
                                 'tribes that besieged Madinah.',
                         ],
                         [
                             'Salman al-Farisi',
                             'The Persian companion who proposed the trench.',
                         ],
                         [
                             'Banu Qurayza',
                             'The Jewish tribe of Madinah whose breach of the pact '
                                 'led to their punishment after the siege.',
                         ],
                         [
                             'Sal’',
                             'The mountain behind the Muslim position at the Trench.',
                         ],
                     ],
        'sources': [
                       {
                           'citation': 'Qur’an 33:9-27',
                           'kind': 'quran',
                           'grade': 'quran',
                           'url': '',
                           'note': 'The siege, the wind and the response of the '
                                       'believers.',
                       },
                       {
                           'citation': 'Qur’an 33:22',
                           'kind': 'quran',
                           'grade': 'quran',
                           'url': '',
                           'note': 'The believers’ recognition of the promised trial.',
                       },
                       {
                           'citation': 'Sahih Muslim 1742',
                           'kind': 'hadith',
                           'grade': 'sahih',
                           'url': '',
                           'note': 'The Prophet’s supplication against the '
                                       'confederates.',
                       },
                       {
                           'citation': 'Ibn Ishaq, *Sirat Rasul Allah*',
                           'kind': 'book',
                           'grade': 'scholarly',
                           'url': '',
                           'note': 'The coalition, the trench and the siege.',
                       },
                       {
                           'citation': 'al-Tabari, *Tarikh*; W. Montgomery Watt, '
                                           '*Muhammad at Medina*',
                           'kind': 'book',
                           'grade': 'scholarly',
                           'url': '',
                           'note': 'The chronology and a modern analysis of the siege '
                                       'and the Banu Qurayza episode.',
                       },
                   ],
        'quiz': [
                    {
                        'text': 'Who suggested digging the trench?',
                        'options': [
                                       'Abu Bakr',
                                       'Umar',
                                       'Salman al-Farisi',
                                       'Khalid',
                                   ],
                        'correct_index': 2,
                        'explanation': 'Salman, a Persian companion, proposed the '
                                           'trench based on siege warfare he knew from '
                                           'his homeland.',
                        'section': 'The coalition',
                        'difficulty': 'easy',
                    },
                    {
                        'text': 'In which year was the siege of the Trench?',
                        'options': [
                                       '3 AH',
                                       '5 AH',
                                       '6 AH',
                                       '8 AH',
                                   ],
                        'correct_index': 1,
                        'explanation': 'The siege took place in Shawwal 5 AH, April '
                                           '627 CE.',
                        'section': 'The siege and the wind',
                        'difficulty': 'easy',
                    },
                    {
                        'text': 'Why did the trench change the battle?',
                        'options': [
                                       'It allowed the Muslims to attack Makkah',
                                       'It neutralised the confederate cavalry and '
                                           'forced a siege the coalition could not '
                                           'sustain',
                                       'It made the Muslims invisible',
                                       'It ended the war immediately',
                                   ],
                        'correct_index': 1,
                        'explanation': 'The ditch stopped the horses and turned the '
                                           'battle into a waiting game, which the '
                                           'confederates lost to cold, hunger and the '
                                           'wind.',
                        'section': 'The trench',
                        'difficulty': 'medium',
                    },
                    {
                        'text': 'What did the believers say when they saw the '
                                    'confederates (33:22)?',
                        'options': [
                                       '“We are doomed”',
                                       '“This is what Allah and His Messenger '
                                           'promised us, and they spoke the truth”',
                                       '“Where is our cavalry?”',
                                       '“Let us make peace”',
                                   ],
                        'correct_index': 1,
                        'explanation': 'The verse records their recognition of the '
                                           'promised trial and their increase in faith.',
                        'section': 'The siege and the wind',
                        'difficulty': 'medium',
                    },
                    {
                        'text': 'A community faces a coalition of problems with fewer '
                                    'resources. Which lesson of the Trench applies first?',
                        'options': [
                                       'Wait for a miracle without action',
                                       'Take good counsel, change the ground with '
                                           'ordinary engineering, and hold the line',
                                       'Attack the strongest enemy immediately',
                                       'Abandon the town',
                                   ],
                        'correct_index': 1,
                        'explanation': 'The trench was ordinary engineering adopted '
                                           'from a foreign expert; the wind came after '
                                           'the community did its part.',
                        'section': 'The trench',
                        'difficulty': 'hard',
                    },
                    {
                        'text': 'The reports on the number of Banu Qurayza men range '
                                    'widely. How should a historian present them?',
                        'options': [
                                       'Choose the largest figure as certain',
                                       'Give the range, label the reports as later '
                                           'estimates, and explain the political context',
                                       'Ignore the episode',
                                       'Treat the Qur’an as giving the number',
                                   ],
                        'correct_index': 1,
                        'explanation': 'The Qur’an refers to the episode without '
                                           'numbers; the figures come from later sirah '
                                           'reports and should be presented with their '
                                           'range and context.',
                        'section': 'Banu Qurayza and the lessons',
                        'difficulty': 'hard',
                    },
                ],
    },

}

# END
