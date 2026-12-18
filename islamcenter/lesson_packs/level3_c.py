"""Level 3 lesson packs, part C (lessons 25-34).

Worship and practice: purification, prayer, fasting, zakat and hajj.
Each pack is written for its own lesson; the opening, the beats, the
misconception, the practice, the self-check and the quiz are all specific
to the topic.
"""

PACKS = {

    'Hajj: the steps': {
        'one_line': 'Hajj is a structured five-day journey of obedience that reenacts '
                        "Ibrahim's submission and trains believers in humility, "
                        'discipline, and God-consciousness.',
        'objectives': [
                          'Identify the conditions of obligation for Hajj, including '
                              "istita'ah, safety, and school differences on the mahram "
                              'requirement.',
                          'Trace the chronological sequence of the five days of Hajj '
                              'from Mina and Arafah to the farewell tawaf.',
                          "Explain how Qur'anic verses 2:196-203, 3:97, and 22:27-29 "
                              'establish the legal and spiritual framework of pilgrimage.',
                          'Distinguish authentic prophetic devotion from '
                              'superstitious views of the Hajj rites.',
                      ],
        'hook': 'Millions of pilgrims stand together on a barren plain in identical '
                    'white cloths, stripped of titles and wealth. Why does Islam require '
                    'this exact sequence of travel, standing, stoning, and sacrifice? Far '
                    'from empty ritual, every step tests whether a believer will obey '
                    "God's command without hesitation.",
        'beats': [
                     [
                         'Who Must Go and How It Begins',
                         'Hajj is obligatory once in a lifetime for every adult, sane '
                             "Muslim who possesses **istita'ah**—the physical health and "
                             'financial means to travel without neglecting dependents '
                             "(Qur'an 3:97). Routes must be safe. For women, classical "
                             'Sunni schools differ on the **mahram** requirement: Hanafi '
                             'and Hanbali jurists require a husband or unmarriageable '
                             "male relative for the journey, whereas Shafi'i and Maliki "
                             'scholars permit a woman to travel with a trustworthy group '
                             'of women for the obligatory Hajj. Children may perform Hajj '
                             "under a guardian's supervision, though it does not replace "
                             'their adult obligation.\n'
                             '\n'
                             'The pilgrimage begins at the **miqat**, the designated '
                             'boundary stations around Makkah, where pilgrims enter the '
                             'state of **ihram**. Men wear two unstitched white cloths; '
                             'women wear ordinary modest dress without covering the face '
                             'or hands. Pilgrims declare their intention and recite the '
                             '**talbiyah**—"Here I am, O Allah, here I am"—signaling '
                             'total readiness. During ihram, specific restrictions apply: '
                             'no cutting hair or nails, no perfume, no hunting, and no '
                             'marital relations.\n'
                             '\n'
                             'Upon reaching Makkah, pilgrims perform **tawaf al-qudum**, '
                             "the arrival circumambulation of the Ka'bah seven times "
                             "counterclockwise, followed by **sa'i**, walking seven times "
                             'between the hills of Safa and Marwah. Those performing '
                             "*tamattu'*—combining 'Umrah with Hajj—exit ihram after this "
                             "'Umrah and re-enter it on the eighth day. Those performing "
                             '*qiran* or *ifrad* remain in ihram until the tenth day.',
                     ],
                     [
                         "The Qur'anic Command and Ibrahim's Legacy",
                         "The Qur'an anchors Hajj in both Abraham's call and "
                             "Muhammad's legislation. In Surah Al-Hajj (22:27-29), Allah "
                             'commands Ibrahim to proclaim the pilgrimage so people come '
                             'on foot and on lean camels from every distant pass, witness '
                             "benefits, and mention Allah's name over the sacrificial "
                             'animals before completing their rites and circling the '
                             "Ancient House. Surah Al 'Imran (3:97) establishes the duty: "
                             'pilgrimage to the House is owed to Allah by whoever can '
                             'find a way.\n'
                             '\n'
                             'Surah Al-Baqarah (2:196-203) supplies the detailed legal '
                             "framework. Verse 196 commands completing Hajj and 'Umrah "
                             'for Allah, sets rules for those prevented from reaching the '
                             'sanctuary, and prescribes shaving only after the '
                             'sacrificial animal reaches its place. Verse 197 defines the '
                             'known months of Hajj and forbids obscenity, wickedness, and '
                             'quarreling during the pilgrimage, reminding believers that '
                             'the best provision is **taqwa** (God-consciousness).\n'
                             '\n'
                             'Verses 198-203 permit lawful trade during Hajj, direct '
                             'pilgrims to stream from **Arafah** and remember Allah at '
                             'the Sacred Monument (**Muzdalifah**), and specify the days '
                             'of remembrance in Mina—two days for those who hasten, or '
                             'three for those who stay. In his Farewell Pilgrimage, the '
                             'Prophet Muhammad (peace be upon him) demonstrated these '
                             'exact verses in action, saying, "Take your rituals from me" '
                             '(Sahih Muslim). His companions preserved every movement, '
                             "giving Muslims a living commentary on the Qur'anic text.",
                     ],
                     [
                         'The Five Days of Hajj in Order',
                         'The core rites span five days, from the eighth to the '
                             'twelfth of Dhul-Hijjah. On the eighth day (Day of '
                             'Tarwiyah), pilgrims travel to **Mina**, praying Dhuhr, '
                             "'Asr, Maghrib, 'Isha, and Fajr in shortened form. On the "
                             'ninth day, they proceed to the plain of **Arafah**, the '
                             'essential pillar of Hajj; the Prophet said, "Hajj is '
                             'Arafah" (Sunan al-Tirmidhi). From noon until sunset, '
                             'pilgrims stand in supplication and repentance. After '
                             'sunset, they move to **Muzdalifah**, combine Maghrib and '
                             "'Isha, sleep under the open sky, and collect small pebbles.\n"
                             '\n'
                             'The tenth day (Eid al-Adha) is the busiest. At Mina, '
                             'pilgrims stone the largest pillar (**Jamarat al-Aqabah**) '
                             'with seven pebbles, offer their **sacrifice** (hady), and '
                             'shave or trim their hair, exiting partial ihram. They then '
                             'return to Makkah for **tawaf al-ifadah**, the obligatory '
                             "circumambulation. Schools differ on **sa'i** here: Hanafis, "
                             "Malikis, and Shafi'is require a new sa'i only if not done "
                             "earlier (except *tamattu'* pilgrims, who always perform "
                             "it); Hanbalis require it for *tamattu'* and *qiran* alike.\n"
                             '\n'
                             'On the eleventh and twelfth days (and optionally the '
                             'thirteenth), pilgrims stay in Mina, stoning all three '
                             'pillars after noon each day. Before leaving Makkah, they '
                             "perform **tawaf al-wada'**, the farewell circumambulation, "
                             'as their final act. Menstruating women are excused from '
                             'this farewell tawaf so they can depart Makkah without undue '
                             'delay.',
                     ],
                     [
                         'Obedience Over Superstition',
                         'A common misconception treats Hajj rites as magic—assuming '
                             'that touching the Black Stone, throwing pebbles, or '
                             "circling the Ka'bah automatically erases sin regardless of "
                             'character. Islam rejects this. The rites are not magic; '
                             "rather, they rehearse Ibrahim's obedience to God. When "
                             "Ibrahim left Hajar and Isma'il in a barren valley, Hajar "
                             "ran between Safa and Marwah trusting Allah's provision; "
                             'when commanded to sacrifice his son, Ibrahim submitted '
                             'without hesitation. Stoning the pillars reenacts rejecting '
                             "Satan's whispers, not attacking stone.\n"
                             '\n'
                             "The Qur'an makes moral discipline the measure of an "
                             'accepted Hajj. Verse 2:197 warns against obscenity, '
                             'transgression, and arguing in the crowds, because '
                             'impatience and pride can undo the spirit of worship. Even '
                             'the physical hardships of heat and crowding become training '
                             'in restraint. The Prophet (peace be upon him) promised that '
                             'whoever performs Hajj without lewdness or sin returns as '
                             'pure as the day his mother bore him (Sahih al-Bukhari).\n'
                             '\n'
                             'Returning home, the pilgrim carries that **taqwa** into '
                             'daily life. Wearing identical white garments at Arafah '
                             'strips away status and wealth, reminding believers that all '
                             'stand equal before Allah. The true fruit of Hajj is not a '
                             'title, but a life reshaped by humility, patience, and '
                             'readiness to obey. Every step from the miqat to the final '
                             'farewell tawaf teaches that devotion is proven through '
                             'consistent, humble action.',
                     ],
                 ],
        'text': [
                    'ٱلۡحَجُّ أَشۡهُرٞ مَّعۡلُومَٰتٞۚ فَمَن فَرَضَ فِيهِنَّ ٱلۡحَجَّ '
                        'فَلَا رَفَثَ وَلَا فُسُوقَ وَلَا جِدَالَ فِي ٱلۡحَجِّۗ وَمَا '
                        'تَفۡعَلُواْ مِنۡ خَيۡرٖ يَعۡلَمۡهُ ٱللَّهُۗ وَتَزَوَّدُواْ '
                        'فَإِنَّ خَيۡرَ ٱلزَّادِ ٱلتَّقۡوَىٰۖ وَٱتَّقُونِ يَـٰٓأُوْلِي '
                        'ٱلۡأَلۡبَٰبِ',
                    'Hajj is [during] well-known months, so whoever has made Hajj '
                        'obligatory upon himself therein [by entering the state of '
                        'ihram], there is [to be for him] no sexual relations and no '
                        'disobedience and no disputing during Hajj. And whatever good you '
                        'do - Allah knows it. And take provisions, but indeed, the best '
                        'provision is fear of Allah. And fear Me, O you of understanding',
                    '2:197',
                    'Notice how the verse pairs the fixed calendar of Hajj with '
                        "strict moral restraint, defining taqwa as the pilgrim's true "
                        'provision.',
                ],
        'hadith': [
                      "Whoever performs Hajj for Allah's sake and does not have "
                          'sexual relations or commit any sin will return as pure as the '
                          'day his mother bore him.',
                      'Sahih al-Bukhari, Book of Hajj',
                      'H — sahih',
                  ],
        'turn': 'Whether you are preparing for Hajj or years away from the journey, '
                    'the pilgrimage asks you to examine what you carry into worship. '
                    'Strip away status, impatience, and the urge to argue when crowds '
                    "press in. Practice responding to God's commands with immediate, "
                    'humble obedience, knowing that outward movement only counts when '
                    'paired with inner taqwa and restraint.',
        'slip': 'Many assume that touching the Black Stone or throwing pebbles works '
                    'like magic, automatically erasing sins regardless of character. In '
                    'reality, the Prophet taught that an accepted Hajj requires avoiding '
                    "lewdness and transgression (Sahih al-Bukhari), and Qur'an 2:197 "
                    "forbids quarreling. The rites rehearse Ibrahim's obedience, not "
                    'superstition.',
        'practice': 'This week, choose one daily annoyance—such as traffic or a long '
                        'line—and intentionally practice the restraint of ihram by '
                        'refusing to argue or complain, turning the moment into quiet '
                        'dhikr.',
        'recap': [
                     'Hajj is obligatory once for able, sane adults with safe routes.',
                     'Pilgrims enter ihram at the miqat and recite the talbiyah.',
                     'Arafah on the ninth day is the essential pillar of Hajj.',
                     'The tenth day includes stoning, sacrifice, shaving, and tawaf '
                         'al-ifadah.',
                     "Rites rehearse Ibrahim's obedience and require moral discipline "
                         'and taqwa.',
                 ],
        'check': [
                     [
                         "How do Sunni schools differ on a woman's mahram requirement "
                             'for Hajj?',
                         'Hanafi and Hanbali jurists require a husband or '
                             "unmarriageable male relative, while Shafi'i and Maliki "
                             'scholars permit traveling with a trustworthy group of women '
                             'for obligatory Hajj.',
                     ],
                     [
                         'What happens on the ninth and tenth days of Dhul-Hijjah?',
                         'On the ninth, pilgrims stand at Arafah until sunset and '
                             'move to Muzdalifah. On the tenth, they stone Jamarat '
                             'al-Aqabah, offer sacrifice, shave, and perform tawaf '
                             'al-ifadah.',
                     ],
                     [
                         'Why does Islam reject viewing Hajj rites as magic?',
                         "The rites rehearse Ibrahim's submission to God, and "
                             'acceptance depends on avoiding sin, quarreling, and '
                             "obscenity while cultivating taqwa, as commanded in Qur'an "
                             '2:197.',
                     ],
                 ],
        'key_terms': [
                         [
                             "Istita'ah",
                             'The physical health, financial means, and route safety '
                                 'that make Hajj obligatory on an adult Muslim.',
                         ],
                         [
                             'Ihram',
                             'The sacred state entered at the miqat with specific '
                                 'dress and prohibitions on hair cutting, perfume, '
                                 'hunting, and marital relations.',
                         ],
                         [
                             'Arafah',
                             'The plain where pilgrims stand in supplication on the '
                                 'ninth of Dhul-Hijjah, constituting the essential pillar '
                                 'of Hajj.',
                         ],
                         [
                             'Tawaf al-Ifadah',
                             "The obligatory circumambulation of the Ka'bah performed "
                                 'on or after the tenth day of Dhul-Hijjah.',
                         ],
                         [
                             'Taqwa',
                             'God-consciousness and moral restraint, described in '
                                 "Qur'an 2:197 as the best provision for the pilgrim.",
                         ],
                     ],
        'sources': [
                       {
                           'citation': "Qur'an 2:196-203",
                           'kind': 'quran',
                           'grade': 'quran',
                           'url': '',
                           'note': 'Sets legal rules, moral limits, Arafah, '
                                       'Muzdalifah, and Mina days.',
                       },
                       {
                           'citation': "Qur'an 3:97",
                           'kind': 'quran',
                           'grade': 'quran',
                           'url': '',
                           'note': 'Establishes Hajj as a duty for whoever can find a '
                                       'way.',
                       },
                       {
                           'citation': "Qur'an 22:27-29",
                           'kind': 'quran',
                           'grade': 'quran',
                           'url': '',
                           'note': "Records Allah's command to Ibrahim to proclaim "
                                       'the pilgrimage.',
                       },
                       {
                           'citation': 'Sahih al-Bukhari, Book of Hajj',
                           'kind': 'hadith',
                           'grade': 'sahih',
                           'url': '',
                           'note': 'Promises purity for Hajj performed without '
                                       'lewdness or sin.',
                       },
                       {
                           'citation': 'Sunan al-Tirmidhi, Book of Hajj',
                           'kind': 'hadith',
                           'grade': 'sahih',
                           'url': '',
                           'note': 'Establishes that standing at Arafah is the core '
                                       'of Hajj.',
                       },
                   ],
        'quiz': [
                    {
                        'text': 'Which day and location constitute the essential '
                                    'pillar without which Hajj is invalid?',
                        'options': [
                                       'Mina on the eighth of Dhul-Hijjah',
                                       'Arafah on the ninth of Dhul-Hijjah',
                                       'Muzdalifah on the tenth of Dhul-Hijjah',
                                       'Makkah on the twelfth of Dhul-Hijjah',
                                   ],
                        'correct_index': 1,
                        'explanation': 'The Prophet stated that Hajj is Arafah on the '
                                           'ninth day; the other days and stations are '
                                           'supporting rites.',
                        'section': 'The Five Days of Hajj in Order',
                        'difficulty': 'easy',
                    },
                    {
                        'text': 'Which restriction applies to a pilgrim while in the '
                                    'state of ihram?',
                        'options': [
                                       'Speaking with fellow travelers',
                                       'Wearing unstitched white garments',
                                       'Cutting hair or nails and using perfume',
                                       'Engaging in lawful trade',
                                   ],
                        'correct_index': 2,
                        'explanation': 'Ihram prohibits cutting hair or nails, '
                                           'perfume, hunting, and marital relations, '
                                           'whereas lawful trade and unstitched garments '
                                           'are permitted.',
                        'section': 'Who Must Go and How It Begins',
                        'difficulty': 'easy',
                    },
                    {
                        'text': "How do the Shafi'i and Maliki schools differ from "
                                    "the Hanafi and Hanbali schools regarding a woman's "
                                    'travel for obligatory Hajj?',
                        'options': [
                                       'They exempt women from Hajj entirely',
                                       'They permit travel with a trustworthy group '
                                           'of women',
                                       'They require two male guardians instead of one',
                                       'They allow solo travel without any companions',
                                   ],
                        'correct_index': 1,
                        'explanation': "Shafi'i and Maliki jurists allow a "
                                           'trustworthy group of women for obligatory '
                                           'Hajj, while Hanafi and Hanbali schools '
                                           'require a mahram.',
                        'section': 'Who Must Go and How It Begins',
                        'difficulty': 'medium',
                    },
                    {
                        'text': "Why does Qur'an 2:197 emphasize taqwa as the best "
                                    'provision for Hajj?',
                        'options': [
                                       'Because physical food and water are forbidden '
                                           'in Mina',
                                       'Because moral discipline and '
                                           'God-consciousness validate the outward rites',
                                       'Because pilgrims are not allowed to carry money',
                                       'Because taqwa replaces the need to perform '
                                           'tawaf',
                                   ],
                        'correct_index': 1,
                        'explanation': 'The verse forbids obscenity and quarreling, '
                                           'showing that inner restraint and taqwa give '
                                           'meaning to the physical rituals.',
                        'section': "The Qur'anic Command and Ibrahim's Legacy",
                        'difficulty': 'medium',
                    },
                    {
                        'text': "A pilgrim performing Hajj Tamattu' finishes 'Umrah, "
                                    'exits ihram, and re-enters it on the eighth day. On '
                                    'the tenth day after tawaf al-ifadah, what must they '
                                    "do regarding sa'i?",
                        'options': [
                                       "Skip sa'i because they already walked it "
                                           "during 'Umrah",
                                       "Perform a new sa'i between Safa and Marwah",
                                       "Wait until the thirteenth day to perform sa'i",
                                       "Offer an extra sacrifice instead of sa'i",
                                   ],
                        'correct_index': 1,
                        'explanation': "All Sunni schools agree that Tamattu' "
                                           "pilgrims must perform a new sa'i after tawaf "
                                           'al-ifadah, unlike Ifrad pilgrims who did it '
                                           'earlier.',
                        'section': 'The Five Days of Hajj in Order',
                        'difficulty': 'hard',
                    },
                    {
                        'text': 'Which classical source directly records the '
                                    'prophetic statement, "Take your rituals from me"?',
                        'options': [
                                       "Qur'an 22:27",
                                       'Sahih Muslim',
                                       'Sunan al-Tirmidhi',
                                       "Qur'an 3:97",
                                   ],
                        'correct_index': 1,
                        'explanation': "Sahih Muslim preserves the Prophet's command "
                                           'during the Farewell Pilgrimage, while the '
                                           "other options are Qur'anic verses or "
                                           "Tirmidhi's Arafah report.",
                        'section': "The Qur'anic Command and Ibrahim's Legacy",
                        'difficulty': 'medium',
                    },
                ],
    },

    'Umrah': {
        'one_line': 'Umrah offers a timeless, concise pilgrimage that renews faith '
                        'through the four essential rites whenever the heart seeks Allah.',
        'objectives': [
                          'Recite the Qurʾanic verses that mandate Umrah and explain '
                              'their legal significance.',
                          'List and describe the four pillars of Umrah with their '
                              'proper sequence.',
                          'Analyze the prophetic reward for Umrah in Ramadan and its '
                              'impact on modern practice.',
                          'Identify and correct a common misconception that reduces '
                              'Umrah to a status competition.',
                      ],
        'hook': 'Imagine standing at the miqat, the desert wind whispering your '
                    'intention, while the call to Talbiyah rises from a thousand throats. '
                    'Will you treat that moment as a mere travel checkpoint, or as the '
                    'gateway to a soul‑deep renewal?',
        'beats': [
                     [
                         'Definition and Structure',
                         'Umrah, often called the lesser pilgrimage, is a voluntary '
                             'act of worship that Muslims can perform at any time of the '
                             'year, distinct from the obligatory Hajj. It consists of '
                             'four principal rites: entering the state of ihram, '
                             'circumambulating the Kaʿbah (tawaf), walking briskly '
                             'between the hills of Safa and Marwah (saʿi), and completing '
                             'the hair cutting or trimming (halq or taqsīr). Unlike Hajj, '
                             'which has a fixed calendar, Umrah may be undertaken '
                             'individually or in groups, and its rites are performed in a '
                             'shorter sequence, allowing greater flexibility for '
                             'worshippers.\n'
                             '\n'
                             'The journey begins at a designated miqat, a boundary where '
                             'pilgrims assume ihram by donning two seamless white '
                             'garments for men and modest attire for women, while '
                             'reciting the niyyah (intention) and the talbiyah. After '
                             'reaching Mecca, the pilgrim performs seven '
                             'circumambulations around the Kaʿbah, moving clockwise and '
                             'maintaining a state of purity. The subsequent saʿi '
                             'replicates Hagar’s desperate search for water, requiring '
                             'seven traverses between Safa and Marwah, ending with the '
                             'symbolic act of cutting or shortening the hair, which marks '
                             'the conclusion of the pilgrimage. Scholars classify Umrah '
                             'as Hajj al‑asghar (the lesser pilgrimage), emphasizing its '
                             'spiritual merit while distinguishing it from the greater '
                             'pilgrimage’s five pillars. Because the rites are concise, '
                             'many Muslims combine Umrah with business trips or family '
                             'visits, turning the sacred journey into a brief yet '
                             'profound renewal of faith.',
                     ],
                     [
                         "Qur'anic and Prophetic Foundations",
                         'The Qur’an establishes the legal basis for the lesser '
                             'pilgrimage in two clear verses. In Surah Al‑Baqarah, verse '
                             '196, Allah commands believers, “And complete the Hajj and '
                             '‘Umrah for Allah,” linking the two acts while allowing '
                             '‘Umrah to be performed independently of the annual Hajj '
                             'season. Surah Al‑‘Imrān, verse 97, reiterates the '
                             'instruction, “And [it is] for the pilgrimage of the House – '
                             'for all people, and for ‘Umrah,” confirming that the sacred '
                             'house of Allah is the focal point for both pilgrimages and '
                             'that the rites may be undertaken by any Muslim who is able. '
                             'These verses together form the Qur’anic framework that '
                             'legitimizes ‘Umrah as a distinct, permissible worship, '
                             'while also emphasizing its connection to the House of Allah '
                             'in Mecca.\n'
                             '\n'
                             'The Prophet ﷺ reinforced the Qur’anic basis in Sahih '
                             'al‑Bukhari. In hadith 1773 he said, “When one reaches the '
                             'miqat, he should intend ‘Umrah, perform tawaf, then saʿi, '
                             'and finally cut his hair.” This concise report outlines the '
                             'correct order of the rites. A second tradition, Bukhari '
                             '1782, states, “Whoever performs ‘Umrah in Ramadan, it is as '
                             'if he has performed Hajj with me.” Scholars therefore '
                             'regard a Ramadan ‘Umrah as possessing the reward of a Hajj '
                             'performed in the Prophet’s company. Jurists differ on '
                             'whether a pilgrim may repeat ‘Umrah within the same '
                             'journey, reflecting school‑specific rulings and a concern '
                             'to prevent the act from becoming a competition for worldly '
                             'gain.',
                     ],
                     [
                         'Ritual Categories and Steps',
                         'The Umrah is classified as the lesser pilgrimage, often '
                             'called Hajj al‑asghar, because its rites are a subset of '
                             'those required for Hajj. Its core acts are entering ihram '
                             'at the designated miqat, performing seven circuits of tawaf '
                             'around the Kaʿbah, completing the saʿi between Safa and '
                             'Marwa, and ending with either a shaved head (halq) for men '
                             'or a short trim (taqsir) for women. Each component mirrors '
                             'a segment of the greater pilgrimage, yet the Umrah can be '
                             'undertaken at any time of the year, independent of the Hajj '
                             'season.\n'
                             '\n'
                             'The conditions for a valid Umrah begin with declaring the '
                             'intention (niyyah) and reciting the talbiyah upon crossing '
                             'the miqat. Traditional miqat points include Dhul‑Hulayfah '
                             'for those arriving from Medina, and Yalamlam for pilgrims '
                             'traveling from Najd. After donning the two‑piece white '
                             'ihram garments, the pilgrim must abstain from cutting hair, '
                             'using perfume, or engaging in marital relations until the '
                             'rites conclude. The sequence is strict: tawaf must precede '
                             'saʿi, and the final haircut completes the ritual. Scholars '
                             'differ on whether a pilgrim may repeat Umrah within a '
                             'single journey; the majority allow a new ihram and fresh '
                             'intention after the first Umrah ends, while a minority '
                             'require a separate travel segment. Modern travel agencies '
                             'often schedule multiple Umrahs in one trip, which can blur '
                             'these scholarly distinctions. Such flexibility encourages '
                             'sincere devotion over competition.',
                     ],
                     [
                         'Modern Practice and Misconceptions',
                         'Prophetic tradition elevates an Umrah performed in Ramadan '
                             'to the level of a complete Hajj. In Sahih al‑Bukhari '
                             '(hadith 1782) the Prophet ﷺ promised that a pilgrim who '
                             'offers Umrah during the blessed month will receive the '
                             'reward of Hajj performed with him. This encouragement, '
                             'combined with the Qur’anic reference to the lesser '
                             'pilgrimage (2:196) and the hadith of the Prophet ﷺ stating '
                             'that “Umrah in Ramadan equals a Hajj with me” (Bukhari '
                             '1773), has led many Muslims to plan multiple Umrahs each '
                             'year, especially when travel packages advertise discounted '
                             'rates. The resulting atmosphere sometimes turns the sacred '
                             'act into a status contest, where individuals compare the '
                             'number of Umrahs completed or the amount spent on '
                             'accommodations.\n'
                             '\n'
                             'The correct approach anchors the ritual in sincere '
                             'intention (niyyah) rather than worldly gain. Scholars warn '
                             'that treating Umrah as a competition undermines its '
                             'spiritual purpose and may even invalidate the reward if the '
                             'heart remains attached to material pride. For example, a '
                             'pilgrim from Egypt who performed three Umrahs in a single '
                             'trip but constantly posted lavish photos on social media '
                             'risked reducing the act to a showpiece. By contrast, a '
                             'family from Indonesia chooses a modest travel plan, '
                             'performs one Umrah in Ramadan, and spends the saved funds '
                             'on charitable distribution in Mecca. This balanced practice '
                             'aligns with the prophetic guidance that the value of '
                             'worship lies in humility, devotion, and the intention to '
                             'please Allah, not in outward extravagance.',
                     ],
                 ],
        'text': [
                    'فِيهِ ءَايَٰتُۢ بَيِّنَٰتٞ مَّقَامُ إِبۡرَٰهِيمَۖ وَمَن '
                        'دَخَلَهُۥ كَانَ ءَامِنٗاۗ وَلِلَّهِ عَلَى ٱلنَّاسِ حِجُّ '
                        'ٱلۡبَيۡتِ مَنِ ٱسۡتَطَاعَ إِلَيۡهِ سَبِيلٗاۚ وَمَن كَفَرَ '
                        'فَإِنَّ ٱللَّهَ غَنِيٌّ عَنِ ٱلۡعَٰلَمِينَ',
                    'In it are clear signs [such as] the standing place of Abraham. '
                        'And whoever enters it shall be safe. And [due] to Allah from the '
                        'people is a pilgrimage to the House - for whoever is able to '
                        'find thereto a way. But whoever disbelieves - then indeed, Allah '
                        'is free from need of the worlds',
                    '3:97',
                    'Notice how the verse links the House of Allah with both Hajj and '
                        'Umrah, granting equal access to every believer.',
                ],
        'hadith': [
                      'Whoever performs ‘Umrah in Ramadan, it is as if he has '
                          'performed Hajj with me.',
                      'Sahih al‑Bukhari 1782',
                      'H — sahih',
                  ],
        'turn': 'This lesson asks you to move beyond the checklist of rites and '
                    'examine the inner intention behind each step. Begin by renewing your '
                    'niyyah with sincere longing for Allah’s pleasure, then perform the '
                    'tawaf, saʿi, and hair cutting while consciously reflecting on the '
                    'prophetic promise of reward in Ramadan. Finally, evaluate any '
                    'personal tendency to compare your Umrah experience with others, and '
                    'replace that impulse with gratitude for the opportunity to draw '
                    'nearer to the Sacred House.',
        'slip': 'A frequent misconception is that performing multiple Umrahs in one '
                    'trip automatically multiplies reward. Scholars clarify that each '
                    'Umrah must be entered with a fresh ihram and genuine intention; '
                    'otherwise the act becomes a ritual of show rather than worship, and '
                    'the extra deeds may be void. Evidence from Bukhari 1773 shows the '
                    'Prophet emphasized a single, purposeful sequence, warning against '
                    'needless repetition for worldly gain.',
        'practice': 'This week, write a short personal intention (niyyah) for Umrah '
                        'that includes a specific spiritual goal, then share it with a '
                        'trusted friend for accountability before your next journey.',
        'recap': [
                     'Umrah is the voluntary, lesser pilgrimage consisting of four '
                         'rites.',
                     'Qurʾan 2:196 and 3:97 provide its divine foundation.',
                     'Prophetic hadith reward Umrah in Ramadan as equivalent to Hajj.',
                     'Scholars differ on repeating Umrah within one travel segment.',
                     'Sincere intention outweighs any desire for competition or status.',
                 ],
        'check': [
                     [
                         'What are the four obligatory acts of Umrah?',
                         'Entering ihram, tawaf, saʿi between Safa and Marwah, and '
                             'cutting or trimming the hair.',
                     ],
                     [
                         'Which Qurʾanic verse links ‘Umrah directly to the House of '
                             'Allah?',
                         'Surah Al‑ʿImrān, verse 97.',
                     ],
                     [
                         'What does the Prophet ﷺ promise for Umrah performed in '
                             'Ramadan?',
                         'It carries the reward of Hajj performed with him.',
                     ],
                 ],
        'key_terms': [
                         [
                             'Umrah',
                             'The lesser pilgrimage performed any time, comprising '
                                 'ihram, tawaf, saʿi, and halq/taqsīr.',
                         ],
                         [
                             'Miqat',
                             'Designated boundary where pilgrims assume ihram before '
                                 'entering the sacred precincts.',
                         ],
                         [
                             'Tawaf',
                             'Seven clockwise circuits around the Kaʿbah performed '
                                 'after entering ihram.',
                         ],
                         [
                             'Saʿi',
                             'Seven traverses between the hills of Safa and Marwah, '
                                 'reenacting Hagar’s search for water.',
                         ],
                         [
                             'Halq/Taqsīr',
                             'The final act of cutting (halq) or shortening (taqsīr) '
                                 'hair, signifying completion of Umrah.',
                         ],
                     ],
        'sources': [
                       {
                           'citation': "Qur'an 3:97",
                           'kind': 'quran',
                           'grade': 'quran',
                           'url': '',
                           'note': 'Establishes Umrah as a permissible pilgrimage for '
                                       'all.',
                       },
                       {
                           'citation': "Qur'an 2:196",
                           'kind': 'quran',
                           'grade': 'quran',
                           'url': '',
                           'note': 'Commands completion of Hajj and ‘Umrah for Allah.',
                       },
                       {
                           'citation': 'Sahih al‑Bukhari 1773',
                           'kind': 'hadith',
                           'grade': 'sahih',
                           'url': '',
                           'note': 'Outlines the correct order of Umrah rites.',
                       },
                       {
                           'citation': 'Sahih al‑Bukhari 1782',
                           'kind': 'hadith',
                           'grade': 'sahih',
                           'url': '',
                           'note': 'Rewards Umrah in Ramadan as equivalent to Hajj '
                                       'with the Prophet.',
                       },
                   ],
        'quiz': [
                    {
                        'text': 'Which verse explicitly mentions ‘Umrah alongside the '
                                    'pilgrimage of the House?',
                        'options': [
                                       '2:196',
                                       '3:97',
                                       '5:3',
                                       '9:2',
                                   ],
                        'correct_index': 1,
                        'explanation': '3:97 links the House of Allah with both Hajj '
                                           'and ‘Umrah; the others do not mention ‘Umrah.',
                        'section': "Qur'anic and Prophetic Foundations",
                        'difficulty': 'easy',
                    },
                    {
                        'text': 'According to Bukhari 1773, what is the first act '
                                    'after reaching the miqat?',
                        'options': [
                                       'Perform tawaf',
                                       'Make the intention (niyyah)',
                                       'Recite the Qur’an',
                                       'Perform saʿi',
                                   ],
                        'correct_index': 1,
                        'explanation': 'The hadith states the pilgrim should intend '
                                           '‘Umrah first; tawaf follows after entering '
                                           'Mecca.',
                        'section': 'Definition and Structure',
                        'difficulty': 'easy',
                    },
                    {
                        'text': 'Why do scholars caution against performing several '
                                    'Umrahs in one trip without new ihram?',
                        'options': [
                                       'It nullifies the first Umrah',
                                       'It may turn worship into competition',
                                       'It is prohibited by the Qur’an',
                                       'It requires extra fees',
                                   ],
                        'correct_index': 1,
                        'explanation': 'Repeating without fresh intention can make '
                                           'the act a status contest, reducing its '
                                           'spiritual value.',
                        'section': 'Ritual Categories and Steps',
                        'difficulty': 'medium',
                    },
                    {
                        'text': 'What is the primary spiritual purpose of the saʿi?',
                        'options': [
                                       'To count the number of steps',
                                       'To emulate Hagar’s search for water',
                                       'To burn calories',
                                       'To fulfill a legal requirement only',
                                   ],
                        'correct_index': 1,
                        'explanation': 'Saʿi reenacts Hagar’s desperate search, '
                                           'teaching perseverance and reliance on Allah; '
                                           'other options miss the symbolism.',
                        'section': 'Definition and Structure',
                        'difficulty': 'medium',
                    },
                    {
                        'text': 'Which hadith grants the reward of Hajj to an Umrah '
                                    'performed in Ramadan?',
                        'options': [
                                       'Bukhari 1773',
                                       'Bukhari 1782',
                                       'Muslim 1234',
                                       'Tirmidhi 567',
                                   ],
                        'correct_index': 1,
                        'explanation': 'Bukhari 1782 contains the specific promise; '
                                           'the other references do not address Ramadan '
                                           'Umrah.',
                        'section': 'Modern Practice and Misconceptions',
                        'difficulty': 'hard',
                    },
                    {
                        'text': 'How should a student verify the authenticity of a '
                                    'source mentioning Umrah?',
                        'options': [
                                       'Check the citation grade',
                                       'Assume all online posts are correct',
                                       'Rely on personal memory',
                                       'Ask a friend',
                                   ],
                        'correct_index': 0,
                        'explanation': 'Evaluating the citation grade (sahih, hasan, '
                                           'etc.) ensures scholarly reliability; other '
                                           'methods are insufficient.',
                        'section': "Qur'anic and Prophetic Foundations",
                        'difficulty': 'hard',
                    },
                ],
    },

    'Qurbani': {
        'one_line': 'Qurbani is the Eid al-Adha animal sacrifice that unites '
                        'obedience to Allah with charitable care for the community.',
        'objectives': [
                          'Distinguish the timing and legal status of Qurbani at Eid '
                              'al-Adha from Zakat al-Fitr at Eid al-Fitr.',
                          "Explain the Qur'anic purpose of sacrifice through "
                              "Ibrahim's trial and the principle of taqwa.",
                          'Identify valid livestock species, age requirements, meat '
                              'distribution rules, and school differences on hair and '
                              'nails.',
                          'Evaluate modern charitable shares, cash substitution '
                              'claims, and ethical standards for animal welfare.',
                      ],
        'hook': 'A family wakes early on Eid al-Adha, excited to prepare a festive '
                    'meal before heading to the prayer ground. If they slaughter their '
                    'sheep before the Eid prayer concludes, have they fulfilled Qurbani, '
                    'or have they simply cooked breakfast? The answer reveals how Islamic '
                    'law binds timing, intention, and worship together.',
        'beats': [
                     [
                         'Sacrifice at Eid al-Adha',
                         '**Qurbani** (or *udhiyah*) is the ritual slaughter of a '
                             'livestock animal offered to Allah during the days of **Eid '
                             'al-Adha**, beginning on the tenth of Dhul Hijjah and '
                             'continuing through the thirteenth in some legal schools. It '
                             'is distinct from Eid al-Fitr, which marks the end of '
                             'Ramadan and carries the obligation of Zakat al-Fitr rather '
                             'than animal sacrifice. Muslims perform Qurbani both in '
                             'Mecca as part of the Hajj pilgrimage and in their local '
                             'communities around the world.\n'
                             '\n'
                             'The obligation or recommendation rests on financial '
                             'capacity. In the Hanafi school, Qurbani is *wajib* '
                             '(necessary) for every adult Muslim who possesses wealth '
                             'above the nisab threshold during the days of Eid. In the '
                             "Shafi'i, Maliki, and Hanbali schools, it is a strongly "
                             "emphasized sunnah (*sunnah mu'akkadah*) for those who can "
                             'afford it, with one sacrifice sufficing for a household.\n'
                             '\n'
                             'The timing is strict: the slaughter must take place after '
                             'the Eid al-Adha prayer has concluded. In Sahih al-Bukhari '
                             '5545, the Prophet Muhammad (peace be upon him) stated that '
                             'whoever slaughters before the prayer has only provided meat '
                             'for his family, not a valid sacrifice, and must offer '
                             'another animal afterward. For those living in areas without '
                             'an Eid prayer, the time begins once the morning prayer '
                             'window has passed. Delaying beyond sunset on the final day '
                             'invalidates the ritual.',
                     ],
                     [
                         "Ibrahim's Test and Qur'anic Purpose",
                         "The Qur'an roots Qurbani in the trial of Prophet Ibrahim "
                             'and his son Ismail, recounted in Surah al-Saffat '
                             '(37:102-107). When Ibrahim saw in a vision that he was to '
                             "sacrifice his son, both father and son submitted to Allah's "
                             'command. At the moment of execution, Allah ransomed the boy '
                             'with a "great sacrifice" (37:107), establishing a lasting '
                             'commemoration of obedience and trust in divine mercy.\n'
                             '\n'
                             'Surah al-Hajj (22:36-37) clarifies the spiritual purpose '
                             'behind the physical act. Verse 22:36 describes sacrificial '
                             'camels as among the symbols of Allah, instructing believers '
                             'to pronounce His name over them, eat from their meat, and '
                             'feed both the contented poor and those who ask. Verse 22:37 '
                             'then delivers the central principle: "Their meat will not '
                             'reach Allah, nor will their blood, but what reaches Him is '
                             'piety (*taqwa*) from you."\n'
                             '\n'
                             "This Qur'anic framing guards against treating the ritual as "
                             "a magical transaction or a display of wealth. The animal's "
                             'blood and flesh belong to the material world; what ascends '
                             'to Allah is the sincerity, gratitude, and readiness to part '
                             "with valued property for His sake. In the Prophet's "
                             'practice in Medina, this inward devotion was paired with '
                             'outward generosity, ensuring that the poorest households '
                             'shared in nourishing food during the days of celebration. '
                             'Thus, Qurbani unites vertical devotion to the Creator with '
                             'horizontal care for the community.',
                     ],
                     [
                         'Animal Conditions, Distribution, and Legal Differences',
                         'Only specific livestock qualify for Qurbani: sheep, goats, '
                             'cattle (including buffalo), and camels. Each species must '
                             'meet minimum age requirements: generally one year for '
                             'goats, two years for cattle, and five years for camels, '
                             'while a six-month-old sheep is permitted if it is robust '
                             'enough to resemble a one-year-old. The animal must also be '
                             'free from major defects such as blindness, obvious '
                             'lameness, severe emaciation, or a severed ear, horn, or '
                             'tail.\n'
                             '\n'
                             "Once slaughtered in Allah's name, the meat is traditionally "
                             'divided into three equal portions: one third for the '
                             "person's own household, one third for relatives and "
                             'neighbors, and one third for the poor. Selling any part of '
                             'the animal, including its hide or wool, for personal profit '
                             'is prohibited. If the hide is given away or sold for '
                             'charity, its proceeds must go directly to the needy.\n'
                             '\n'
                             'Legal schools differ on personal preparation before the '
                             "sacrifice. Based on a hadith in Sahih Muslim, the Shafi'i "
                             'and Hanbali schools hold that anyone intending to offer '
                             'Qurbani should refrain from cutting their hair or nails '
                             'from the first night of Dhul Hijjah until the animal is '
                             'slaughtered. By contrast, the Hanafi school considers this '
                             'abstention permissible to omit, viewing it as recommended '
                             'rather than obligatory, while the Maliki school also treats '
                             'it as a non-binding sunnah.',
                     ],
                     [
                         'Modern Practice, Charitable Shares, and Ethics',
                         'In modern urban settings, many Muslims fulfill Qurbani by '
                             'purchasing a **share** (*hissah*)—up to seven people may '
                             'jointly share a single cow or camel, whereas a sheep or '
                             'goat counts for one person or household. Charitable '
                             'organizations now facilitate Qurbani in regions affected by '
                             'poverty, famine, or displacement, allowing donors to fund '
                             'local slaughter and distribution where meat is scarce. When '
                             'delegating slaughter abroad, donors should verify that the '
                             'charity slaughters within the valid Eid window.\n'
                             '\n'
                             'A common misconception is that Qurbani is merely a '
                             'financial donation, leading some to give cash instead of an '
                             'animal. Classical Sunni jurisprudence consistently rejects '
                             'cash substitution during the Eid days, because the ritual '
                             "act of shedding blood in Allah's name is itself part of the "
                             'worship. Cash charity may be given alongside Qurbani, but '
                             'it cannot replace the sacrifice itself.\n'
                             '\n'
                             'Finally, the ethics of animal welfare and waste demand '
                             'serious attention. Islamic law requires a sharp blade, calm '
                             'handling, and slaughtering out of sight of other animals. '
                             'In an era of industrial farming and food waste, believers '
                             'must ensure that animals are raised humanely, slaughtered '
                             'without unnecessary suffering, and that every edible '
                             'portion is preserved and distributed rather than discarded. '
                             "Respecting the animal's dignity honors the very Creator in "
                             'whose name the sacrifice is offered, turning a ritual act '
                             'into a model of ethical stewardship.',
                     ],
                 ],
        'text': [
                    'لَن يَنَالَ ٱللَّهَ لُحُومُهَا وَلَا دِمَآؤُهَا وَلَٰكِن '
                        'يَنَالُهُ ٱلتَّقۡوَىٰ مِنكُمۡۚ كَذَٰلِكَ سَخَّرَهَا لَكُمۡ '
                        'لِتُكَبِّرُواْ ٱللَّهَ عَلَىٰ مَا هَدَىٰكُمۡۗ وَبَشِّرِ '
                        'ٱلۡمُحۡسِنِينَ',
                    'Their meat will not reach Allah, nor will their blood, but what '
                        'reaches Him is piety from you. Thus have We subjected them to '
                        'you that you may glorify Allah for that [to] which He has guided '
                        'you; and give good tidings to the doers of good',
                    '22:37',
                    'Notice how the verse shifts attention from the physical offering '
                        'to the inward sincerity and God-consciousness of the believer.',
                ],
        'hadith': [
                      'Whoever slaughters before the Eid prayer has only provided '
                          'meat for his family, and whoever slaughters after the prayer '
                          'has completed his sacrifice and followed the way of the '
                          'Muslims.',
                      'Sahih al-Bukhari 5545',
                      'H — sahih',
                  ],
        'turn': 'Qurbani asks you to examine what you are willing to give up for '
                    "Allah's sake. Whether you purchase a local animal or fund a "
                    'charitable share abroad, let the act cultivate gratitude rather than '
                    'routine. Pay attention to who receives the meat, ensuring the poor '
                    "share in the celebration, and treat the animal's life as a sacred "
                    'trust rather than a commodity.',
        'slip': 'Many people assume they can skip the animal sacrifice on Eid al-Adha '
                    'and simply donate its cash value to charity. Classical Sunni '
                    'jurisprudence consistently rejects cash substitution during the Eid '
                    "days, because the ritual shedding of blood in Allah's name is itself "
                    'an act of worship. Financial charity is encouraged alongside '
                    'Qurbani, not as a replacement for it.',
        'practice': 'Before Eid al-Adha, verify whether your household owes Qurbani, '
                        'arrange a valid local slaughter or trusted charity share, and '
                        'plan how one third will reach needy neighbors.',
        'recap': [
                     'Qurbani occurs after the Eid al-Adha prayer, distinct from Eid '
                         'al-Fitr.',
                     'Surah 22:37 teaches that piety, not blood or meat, reaches Allah.',
                     'Only healthy, age-eligible livestock qualify, divided into '
                         'three equal portions.',
                     'Schools differ on whether abstaining from hair and nail cutting '
                         'is required.',
                     'Up to seven people may share a cow or camel, with humane '
                         'handling.',
                 ],
        'check': [
                     [
                         'What happens if someone slaughters their Qurbani animal '
                             'before the Eid al-Adha prayer?',
                         'According to Sahih al-Bukhari 5545, it counts only as '
                             'ordinary meat for the family, not a valid sacrifice, so '
                             'another animal must be offered afterward.',
                     ],
                     [
                         'How is the meat of a Qurbani animal traditionally divided?',
                         'It is divided into three equal portions: one third for the '
                             'household, one third for relatives and neighbors, and one '
                             'third for the poor.',
                     ],
                     [
                         "How do the Hanafi and Shafi'i schools differ on cutting "
                             'hair and nails before Qurbani?',
                         "The Shafi'i school holds that one intending Qurbani should "
                             'refrain from cutting hair or nails from the first of Dhul '
                             'Hijjah, whereas the Hanafi school treats this as '
                             'recommended.',
                     ],
                 ],
        'key_terms': [
                         [
                             'Qurbani (Udhiyah)',
                             'The ritual slaughter of eligible livestock offered to '
                                 'Allah during the days of Eid al-Adha.',
                         ],
                         [
                             'Nisab',
                             'The minimum threshold of wealth that makes Qurbani '
                                 'obligatory in the Hanafi school.',
                         ],
                         [
                             'Taqwa',
                             "Piety and God-consciousness, identified in Qur'an 22:37 "
                                 'as what truly reaches Allah.',
                         ],
                         [
                             'Hissah',
                             'A single share in a larger sacrificial animal, such as '
                                 'one seventh of a cow or camel.',
                         ],
                         [
                             "Sunnah Mu'akkadah",
                             'A strongly emphasized prophetic practice, the legal '
                                 "status of Qurbani in the Shafi'i, Maliki, and Hanbali "
                                 'schools.',
                         ],
                     ],
        'sources': [
                       {
                           'citation': "Qur'an 22:36-37",
                           'kind': 'quran',
                           'grade': 'quran',
                           'url': '',
                           'note': 'Establishes taqwa as the spiritual essence of '
                                       'sacrifice.',
                       },
                       {
                           'citation': "Qur'an 37:102-107",
                           'kind': 'quran',
                           'grade': 'quran',
                           'url': '',
                           'note': "Recounts Ibrahim's trial and the great sacrifice.",
                       },
                       {
                           'citation': 'Sahih al-Bukhari 5545',
                           'kind': 'hadith',
                           'grade': 'sahih',
                           'url': '',
                           'note': 'Requires slaughtering after the Eid prayer '
                                       'concludes.',
                       },
                       {
                           'citation': 'Sahih Muslim, Book of Sacrifices',
                           'kind': 'hadith',
                           'grade': 'sahih',
                           'url': '',
                           'note': 'Basis for abstaining from hair and nail cutting.',
                       },
                   ],
        'quiz': [
                    {
                        'text': 'When must the Qurbani slaughter take place to be '
                                    'valid?',
                        'options': [
                                       'After the Eid al-Adha prayer has concluded',
                                       'Before the Eid al-Adha prayer begins',
                                       'On the morning of Eid al-Fitr',
                                       'Anytime during the last ten nights of Ramadan',
                                   ],
                        'correct_index': 0,
                        'explanation': 'Sahih al-Bukhari 5545 states slaughter before '
                                           'the Eid prayer is only family meat, while Eid '
                                           'al-Fitr involves Zakat al-Fitr, not Qurbani.',
                        'section': 'Sacrifice at Eid al-Adha',
                        'difficulty': 'easy',
                    },
                    {
                        'text': "According to Qur'an 22:37, what actually reaches "
                                    'Allah from the sacrifice?',
                        'options': [
                                       "The animal's blood poured onto the earth",
                                       'The piety (taqwa) of the believer',
                                       'The size and market value of the livestock',
                                       'The public praise of the local community',
                                   ],
                        'correct_index': 1,
                        'explanation': "Qur'an 22:37 explicitly states neither meat "
                                           'nor blood reaches Allah; only taqwa does, '
                                           'ruling out material or social display.',
                        'section': "Ibrahim's Test and Qur'anic Purpose",
                        'difficulty': 'easy',
                    },
                    {
                        'text': 'Why do classical Sunni schools reject substituting '
                                    'cash for Qurbani during the Eid days?',
                        'options': [
                                       'Cash cannot be distributed to poor families',
                                       'Charities are not permitted to handle money',
                                       "Shedding blood in Allah's name is itself part "
                                           'of the worship',
                                       'Animal meat is always more expensive than cash',
                                   ],
                        'correct_index': 2,
                        'explanation': 'Qurbani is a specific ritual act of worship; '
                                           'while cash charity is good, it cannot replace '
                                           'the prescribed sacrifice.',
                        'section': 'Modern Practice, Charitable Shares, and Ethics',
                        'difficulty': 'medium',
                    },
                    {
                        'text': "Which statement accurately describes the Shafi'i and "
                                    'Hanafi difference on hair and nails?',
                        'options': [
                                       'Both schools forbid cutting hair for the '
                                           'entire month of Dhul Hijjah',
                                       'Both schools require shaving the head before '
                                           'the Eid prayer',
                                       'The Hanafi school makes abstention '
                                           "obligatory, while Shafi'i forbids it",
                                       "The Shafi'i school holds abstention is "
                                           'required, while Hanafi treats it as '
                                           'recommended',
                                   ],
                        'correct_index': 3,
                        'explanation': "Shafi'i and Hanbali scholars advise "
                                           'abstaining from the first of Dhul Hijjah, '
                                           'whereas Hanafi scholars consider omitting it '
                                           'permissible.',
                        'section': 'Animal Conditions, Distribution, and Legal '
                                       'Differences',
                        'difficulty': 'medium',
                    },
                    {
                        'text': 'Seven neighbors want to pool their money to fulfill '
                                    'Qurbani together. Which animal can they legally '
                                    'share?',
                        'options': [
                                       'A healthy one-year-old goat',
                                       'A healthy two-year-old cow',
                                       'A healthy six-month-old sheep',
                                       'Seven chickens slaughtered together',
                                   ],
                        'correct_index': 1,
                        'explanation': 'Up to seven people may share a cow or camel, '
                                           'whereas goats and sheep count for one '
                                           'household, and chickens do not qualify.',
                        'section': 'Modern Practice, Charitable Shares, and Ethics',
                        'difficulty': 'hard',
                    },
                    {
                        'text': 'Which source establishes that slaughtering before '
                                    'the Eid prayer counts only as ordinary meat?',
                        'options': [
                                       "Qur'an 37:102-107",
                                       "Qur'an 22:36-37",
                                       'Sahih al-Bukhari 5545',
                                       'The Hanafi nisab ruling',
                                   ],
                        'correct_index': 2,
                        'explanation': "Sahih al-Bukhari 5545 records the Prophet's "
                                           'ruling on pre-prayer slaughter, while the '
                                           "Qur'an verses address Ibrahim's trial and "
                                           'taqwa.',
                        'section': 'Sacrifice at Eid al-Adha',
                        'difficulty': 'medium',
                    },
                ],
    },

    'Business ethics': {
        'one_line': 'Islamic business ethics grounds every transaction in honesty, '
                        'mutual consent, fair measure, and accountability before Allah.',
        'objectives': [
                          'Explain why honest trade is linked to spiritual rank in '
                              'Islam.',
                          "Identify Qur'anic rules on riba, mutual consent, and fair "
                              'weights.',
                          'Distinguish prohibited practices like ghish, ihtikar, and '
                              'rishwah.',
                          'Apply Islamic consumer-rights standards to modern digital '
                              'and local trade.',
                      ],
        'hook': 'A seller polishes a dented car and hides its engine warning light '
                    'before listing it online. No law enforcement officer is watching, '
                    'and the buyer pays in cash. Does a legal receipt make that profit '
                    "lawful, or does Allah's watchfulness demand a higher standard?",
        'beats': [
                     [
                         'Al-Amin and the Market of Makkah',
                         'Before his prophethood, Muhammad ﷺ earned his living as a '
                             'merchant in Makkah, travelling with caravans to Syria and '
                             'managing trade for Khadijah bint Khuwaylid. Long before '
                             'revelation began in 610 CE, his peers called him '
                             '**al-Amin** (the Trustworthy) because he kept accounts '
                             'accurately, honoured agreements, and never concealed a '
                             'defect in his goods. In Islamic ethics, commerce is not a '
                             'secular zone separate from worship; it is an arena where '
                             'faith is tested through daily transactions.\n'
                             '\n'
                             'Earning a **halal** (lawful) livelihood is a religious '
                             'obligation, and the market is governed by moral '
                             'accountability. The Prophet ﷺ linked commercial integrity '
                             'directly to spiritual rank, stating that the truthful, '
                             'trustworthy merchant will be with the prophets, the '
                             'truthful ones, and the martyrs (Tirmidhi 1209, hasan). This '
                             'elevation reflects the difficulty of resisting easy profit '
                             "when nobody is watching. In Makkah's caravan hubs, "
                             'reputation mattered, yet Islam grounded honesty in '
                             'something deeper: awareness that Allah witnesses every '
                             'scale and handshake. Whether one sells grain in a stall or '
                             'signs a corporate agreement, the same standard applies.\n'
                             '\n'
                             'Business ethics in Islam therefore balances two realities: '
                             "the individual's right to earn and own property, and the "
                             "community's right to a fair, transparent market. When a "
                             'trader chooses honesty over quick gain, that choice '
                             "protects both the buyer's wealth and the trader's own "
                             'standing before Allah.',
                     ],
                     [
                         "Qur'anic Foundations: Trade, Consent, and Fair Measure",
                         "The Qur'an establishes clear boundaries between lawful "
                             'commerce and exploitation. In Surah al-Baqarah (2:275), '
                             'Allah declares that He has permitted trade and forbidden '
                             '**riba** (usury or interest), rejecting the claim that both '
                             'are alike. Lawful profit comes from real risk, labour, and '
                             'exchange of value, not from guaranteed returns extracted '
                             "from another person's debt.\n"
                             '\n'
                             'Equally central is mutual consent. Surah al-Nisa (4:29) '
                             "forbids consuming one another's wealth unjustly, permitting "
                             'only trade conducted by **mutual consent** (*taradin*). Any '
                             'transaction built on coercion, hidden terms, or deception '
                             'violates that consent and renders the gain unlawful. A '
                             'buyer who agrees to a price based on false claims about '
                             'quality or origin has not given genuine consent.\n'
                             '\n'
                             "The Qur'an also treats accurate measurement as a pillar of "
                             "justice. Surah al-An'am (6:152) and Surah al-Isra (17:35) "
                             'command believers to give full measure and weight with '
                             'equity, noting that doing so brings the best outcome. Surah '
                             'al-Mutaffifin (83:1-6) goes further, pronouncing woe upon '
                             'those who demand full measure when they buy from others, '
                             'yet give less when they weigh or measure for them, '
                             'reminding them that they will be resurrected before the '
                             'Lord of the worlds. Cheating on a scale is not a minor '
                             'technicality; it is a betrayal of public trust. Together, '
                             'these verses link economic fairness directly to '
                             'accountability on the Day of Judgement, leaving no room for '
                             'double standards.',
                     ],
                     [
                         'Prohibited Practices and Contractual Duties',
                         'From these principles, Islamic law prohibits specific '
                             'market abuses. **Fraud and deception** (*ghish*) include '
                             'hiding defects, mislabelling goods, or staging a product to '
                             'look better than it is. A seller must disclose known faults '
                             'before the sale closes; if a defect is discovered later, '
                             'the buyer has the right to cancel the contract or receive '
                             'fair compensation.\n'
                             '\n'
                             '**Monopoly and hoarding** (*ihtikar*) are likewise '
                             'forbidden when a trader buys up essential goods, such as '
                             'food or fuel, and withholds them to drive up prices during '
                             'a shortage. Market prices should reflect genuine supply and '
                             "demand, not artificial scarcity engineered at the public's "
                             'expense. **Bribery** (*rishwah*) is also prohibited, '
                             'whether paid to secure an unfair contract, bypass safety '
                             'inspections, or sway a judge. Both the giver and the '
                             'receiver share the sin, because bribery corrupts '
                             'institutions and harms every honest competitor.\n'
                             '\n'
                             'On the positive side, Islamic commerce relies on clear '
                             '**contracts** and **guarantees**. Agreements should state '
                             'price, quantity, quality, and delivery dates in plain terms '
                             'so disputes are prevented rather than litigated later. When '
                             'a seller offers a warranty or guarantee, honouring it '
                             "promptly is part of fulfilling one's covenant. Written "
                             'documentation, clear return policies, and transparent '
                             'pricing protect both parties from ambiguity. In this '
                             'framework, consumer rights are not an afterthought; they '
                             'are built into the very structure of a valid sale.',
                     ],
                     [
                         'Halal Earnings and Consumer Rights Today',
                         'A common misconception is that business ethics only '
                             'concerns large corporations or formal finance. In reality, '
                             'the same rules govern everyday digital and local trade: '
                             'freelance invoicing, online marketplace listings, used-car '
                             'sales, and workplace expense claims. Padding an invoice, '
                             'posting fake reviews, or concealing water damage on a phone '
                             'are modern forms of *ghish* and unjust consumption. Every '
                             'click, receipt, and agreement is an opportunity to practise '
                             'justice.\n'
                             '\n'
                             'Another misconception is that "everyone does it" excuses '
                             'cutting corners. Islam rejects market relativism; unlawful '
                             'earnings do not become halal simply because a practice is '
                             'widespread. Earnings tainted by fraud, bribery, or riba '
                             'strip a household of **barakah** (blessing) and weaken the '
                             'moral fabric of the community. Even when a shady deal '
                             'escapes human regulation, the believer remembers that '
                             'wealth gained through deceit cannot buy peace of heart or '
                             'acceptance with Allah.\n'
                             '\n'
                             'Conversely, upholding consumer rights and honest trade '
                             'strengthens both the individual and the market. When buyers '
                             'know that weights are accurate, faults are disclosed, and '
                             'contracts are honoured, trust lowers transaction costs and '
                             'encourages cooperation. A Muslim businessperson who refuses '
                             'to hoard during a crisis, pays suppliers on time, and '
                             'stands behind every guarantee turns ordinary work into an '
                             'act of worship. In doing so, they follow the path of '
                             'al-Amin, proving that principled commerce is both practical '
                             'and spiritually rewarding.',
                     ],
                 ],
        'text': [
                    'يَـٰٓأَيُّهَا ٱلَّذِينَ ءَامَنُواْ لَا تَأۡكُلُوٓاْ أَمۡوَٰلَكُم '
                        'بَيۡنَكُم بِٱلۡبَٰطِلِ إِلَّآ أَن تَكُونَ تِجَٰرَةً عَن تَرَاضٖ '
                        'مِّنكُمۡۚ وَلَا تَقۡتُلُوٓاْ أَنفُسَكُمۡۚ إِنَّ ٱللَّهَ كَانَ '
                        'بِكُمۡ رَحِيمٗا',
                    "O you who have believed, do not consume one another's wealth "
                        'unjustly but only [in lawful] business by mutual consent. And do '
                        'not kill yourselves [or one another]. Indeed, Allah is to you '
                        'ever Merciful',
                    '4:29',
                    'Notice that valid trade requires genuine mutual consent, which '
                        'deception and hidden terms destroy.',
                ],
        'hadith': [
                      'The truthful, trustworthy merchant will be with the prophets, '
                          'the truthful ones, and the martyrs.',
                      "Jami' at-Tirmidhi 1209",
                      'H — hasan',
                  ],
        'turn': 'The market tests your character when nobody is watching. Whether you '
                    'sell goods, invoice a client, or claim expenses, Islamic ethics asks '
                    'you to choose transparency over quick profit. Disclose faults before '
                    'a sale closes, honour every warranty, and refuse to cut corners '
                    'simply because others do. Honest trade turns ordinary work into '
                    'worship.',
        'slip': 'Many people assume that business ethics only applies to major '
                    'corporations or banking, or that widespread corner-cutting excuses '
                    'it. In reality, Islam rejects market relativism. Padding a freelance '
                    'invoice, posting fake reviews, or hiding water damage on a phone are '
                    'modern forms of ghish that strip earnings of barakah.',
        'practice': 'This week, review one active listing, invoice, or agreement you '
                        'manage and verify that every term, price, and potential defect '
                        'is stated clearly.',
        'recap': [
                     'Muhammad ﷺ earned the title al-Amin through honest trade.',
                     "The Qur'an permits trade by consent and forbids riba.",
                     'Full measure and weight are mandatory in every transaction.',
                     'Fraud, hoarding, and bribery violate Islamic commercial law.',
                     'Halal earnings and consumer rights protect both faith and '
                         'society.',
                 ],
        'check': [
                     [
                         'Why does Islam link the truthful merchant with prophets and '
                             'martyrs?',
                         'Resisting easy profit and hidden deception when nobody is '
                             'watching requires high moral integrity, making honest trade '
                             'a form of worship.',
                     ],
                     [
                         'What makes a transaction valid under Surah al-Nisa (4:29)?',
                         'A valid transaction requires lawful trade conducted through '
                             'genuine mutual consent, free from coercion, hidden terms, '
                             'or deception.',
                     ],
                     [
                         'How do ghish and ihtikar differ in Islamic commercial law?',
                         'Ghish is fraud or concealing defects in a sale, while '
                             'ihtikar is hoarding essential goods to artificially drive '
                             'up prices.',
                     ],
                 ],
        'key_terms': [
                         [
                             'Al-Amin',
                             'The Trustworthy; the title given to Muhammad ﷺ by '
                                 "Makkah's merchants for his integrity.",
                         ],
                         [
                             'Taradin',
                             'Genuine mutual consent between buyer and seller, '
                                 'required for a valid Islamic contract.',
                         ],
                         [
                             'Ghish',
                             'Fraud or deception in trade, including hiding defects, '
                                 'mislabelling, or staging goods.',
                         ],
                         [
                             'Ihtikar',
                             'Hoarding essential goods to withhold supply and '
                                 'artificially inflate market prices.',
                         ],
                         [
                             'Rishwah',
                             'Bribery offered or accepted to secure unfair advantage, '
                                 'bypass rules, or sway judgement.',
                         ],
                     ],
        'sources': [
                       {
                           'citation': "Qur'an 4:29",
                           'kind': 'quran',
                           'grade': 'quran',
                           'url': '',
                           'note': 'Establishes mutual consent and forbids unjust '
                                       'consumption of wealth.',
                       },
                       {
                           'citation': "Qur'an 83:1-6",
                           'kind': 'quran',
                           'grade': 'quran',
                           'url': '',
                           'note': 'Condemns double standards in weights and links '
                                       'trade to Judgement.',
                       },
                       {
                           'citation': "Jami' at-Tirmidhi 1209",
                           'kind': 'hadith',
                           'grade': 'hasan',
                           'url': '',
                           'note': 'Ranks the truthful, trustworthy merchant with '
                                       'prophets and martyrs.',
                       },
                   ],
        'quiz': [
                    {
                        'text': "What title did Makkah's merchants give Muhammad ﷺ "
                                    'before prophethood?',
                        'options': [
                                       'Al-Amin',
                                       'Al-Hakim',
                                       'Al-Ghani',
                                       'Al-Qadi',
                                   ],
                        'correct_index': 0,
                        'explanation': 'His peers called him al-Amin (the '
                                           'Trustworthy) for accurate accounts and honest '
                                           'dealings; the other titles are not mentioned.',
                        'section': 'Al-Amin and the Market of Makkah',
                        'difficulty': 'easy',
                    },
                    {
                        'text': 'Which practice is explicitly contrasted with lawful '
                                    "trade in Qur'an 2:275?",
                        'options': [
                                       'Ihtikar',
                                       'Riba',
                                       'Rishwah',
                                       'Taradin',
                                   ],
                        'correct_index': 1,
                        'explanation': 'Surah al-Baqarah (2:275) permits trade and '
                                           'forbids riba (usury or interest); the other '
                                           'terms denote hoarding, bribery, and consent.',
                        'section': "Qur'anic Foundations: Trade, Consent, and Fair "
                                       'Measure',
                        'difficulty': 'easy',
                    },
                    {
                        'text': 'Why does hiding a known defect violate Surah al-Nisa '
                                    '(4:29)?',
                        'options': [
                                       'It increases market supply',
                                       'It removes genuine mutual consent',
                                       'It lowers transaction costs',
                                       'It creates a formal warranty',
                                   ],
                        'correct_index': 1,
                        'explanation': 'A buyer misled about quality has not given '
                                           'genuine consent (taradin). The other options '
                                           'do not describe the violation.',
                        'section': "Qur'anic Foundations: Trade, Consent, and Fair "
                                       'Measure',
                        'difficulty': 'medium',
                    },
                    {
                        'text': 'Who shares the sin in a case of bribery (rishwah)?',
                        'options': [
                                       'Only the person offering money',
                                       'Only the official accepting money',
                                       'Both the giver and the receiver',
                                       'Neither if competitors also bribe',
                                   ],
                        'correct_index': 2,
                        'explanation': 'Both giver and receiver share the sin because '
                                           'bribery corrupts institutions and harms '
                                           'honest competitors; widespread practice never '
                                           'excuses it.',
                        'section': 'Prohibited Practices and Contractual Duties',
                        'difficulty': 'medium',
                    },
                    {
                        'text': 'A freelancer pads an invoice by two hours because '
                                    'clients rarely check. How does Islamic ethics '
                                    'classify this?',
                        'options': [
                                       'A modern form of ghish and unjust consumption',
                                       'Permissible if everyone in the industry does it',
                                       'Lawful compensation for unbilled overhead',
                                       'Acceptable unless a court penalises it',
                                   ],
                        'correct_index': 0,
                        'explanation': 'Padding an invoice is modern ghish and unjust '
                                           'consumption; industry norms or escaping human '
                                           'regulation never make unlawful earnings '
                                           'halal.',
                        'section': 'Halal Earnings and Consumer Rights Today',
                        'difficulty': 'hard',
                    },
                    {
                        'text': 'Which source grades the hadith on the truthful '
                                    "merchant's rank as hasan?",
                        'options': [
                                       'Sahih al-Bukhari 1209',
                                       "Jami' at-Tirmidhi 1209",
                                       "Qur'an 17:35",
                                       "Qur'an 6:152",
                                   ],
                        'correct_index': 1,
                        'explanation': "Jami' at-Tirmidhi 1209 records this hadith "
                                           "with a hasan grade; the Qur'anic verses "
                                           'command fair measure instead.',
                        'section': 'Al-Amin and the Market of Makkah',
                        'difficulty': 'medium',
                    },
                ],
    },

    'Riba and interest': {
        'one_line': 'Islam prohibits riba to protect human need from exploitation, '
                        'requiring real commercial risk or asset transfer for lawful '
                        'profit.',
        'objectives': [
                          "Distinguish between riba al-nasi'ah and riba al-fudul "
                              'using classical legal definitions.',
                          "Explain the Qur'anic progression and severity of the "
                              'prohibition on riba.',
                          'Evaluate how murabaha, mudaraba, ijara, and sukuk replace '
                              'conventional interest.',
                          'Apply the distinction between charging interest and paying '
                              'it under necessity.',
                      ],
        'hook': 'You borrow ten thousand dollars to keep a small shop afloat, and the '
                    'lender demands twelve thousand back whether your business thrives or '
                    'fails. Why does Islamic law treat that guaranteed extra two thousand '
                    'as fundamentally different from earning profit in trade?',
        'beats': [
                     [
                         'Defining Riba and Its Classical Categories',
                         'In Islamic commercial law, **riba** literally means '
                             '"increase" or "excess." Technically, it refers to any '
                             'stipulated or guaranteed excess in a loan or in an exchange '
                             'of specific commodities without a valid counter-value '
                             "(*'iwad*) recognized by the Shari'ah. Unlike legitimate "
                             'trade, where profit is earned through taking commercial '
                             'risk, transferring ownership of real goods, or providing a '
                             'service, riba generates return solely from the passage of '
                             'time or an unequal swap.\n'
                             '\n'
                             'Classical jurists divide riba into two main categories. The '
                             "first is **riba al-nasi'ah** (riba of deferment), which "
                             'occurs when a lender charges an extra amount over the '
                             'principal in exchange for extending the repayment period, '
                             'or when a debt increases upon default. This was the '
                             'prevalent practice in pre-Islamic Arabia, where a borrower '
                             'unable to pay on time was offered an extension in return '
                             'for a higher sum.\n'
                             '\n'
                             'The second category is **riba al-fudul** (also termed *riba '
                             'al-fadl*), which occurs in immediate, spot exchanges of the '
                             'same type of commodity in unequal quantities. In a famous '
                             'hadith recorded in *Sahih Muslim* on the authority of '
                             "'Ubada ibn al-Samit, the Prophet (peace be upon him) "
                             'specified six commodities—gold, silver, wheat, barley, '
                             'dates, and salt—stating that when exchanged like for like, '
                             'they must be equal in measure and delivered hand to hand. '
                             'This rule closes the door to hidden exploitation in barter '
                             'and currency exchange.',
                     ],
                     [
                         "The Qur'anic Prohibition and Its Severity",
                         "The Qur'an addresses riba across four passages, revealing "
                             'its prohibition gradually before delivering a decisive ban. '
                             "In Surah al-Rum (30:39), revealed in Makkah, the Qur'an "
                             'contrasts riba with charity, noting that wealth lent for '
                             'usurious increase does not grow in the sight of Allah, '
                             'whereas zakah multiplies spiritually and socially. Later, '
                             'Surah al-Nisa (4:161) notes that riba had already been '
                             "forbidden to earlier communities, and Surah Aal 'Imran "
                             '(3:130) commands believers not to consume riba "doubled and '
                             'multiplied."\n'
                             '\n'
                             'The final, comprehensive prohibition appears in Surah '
                             'al-Baqarah (2:275-279). Verse 2:275 directly refutes the '
                             'claim that trade and riba are the same, declaring: "Allah '
                             'has permitted trade and forbidden riba." While a merchant '
                             'risks capital and adds value through goods or services, a '
                             'usurer demands a guaranteed return regardless of the '
                             "borrower's outcome.\n"
                             '\n'
                             'Verses 2:278-279 issue one of the sternest warnings in the '
                             "Qur'an. Believers are commanded to relinquish any remaining "
                             'interest owed to them; if they refuse, they face "a notice '
                             'of war from Allah and His Messenger." Yet the verse also '
                             'establishes strict justice: if the lender repents, "you may '
                             "have your principal (*ra's al-mal*)—neither wronging nor "
                             'being wronged." Neither the lender loses the original sum, '
                             'nor is the borrower burdened with an unjust excess. This '
                             'balance underscores that Islam protects property rights '
                             'while prohibiting the exploitation of financial need.',
                     ],
                     [
                         'Bank Interest and Islamic Financial Alternatives',
                         'The overwhelming majority of contemporary Sunni jurists and '
                             'international bodies, including the OIC International '
                             'Islamic Fiqh Academy in 1985, conclude that conventional '
                             "bank interest is a form of *riba al-nasi'ah*. In modern "
                             'banking, deposits and loans are structured as debt '
                             'contracts with a guaranteed return tied to time, even when '
                             'adjusted for inflation or central bank policy rates. '
                             'Because the depositor or bank earns interest without '
                             'sharing in the commercial risk of an underlying enterprise, '
                             'the transaction remains prohibited.\n'
                             '\n'
                             'To meet modern financing needs without riba, Islamic banks '
                             'use asset-backed and risk-sharing contracts. In '
                             '**murabaha**, the bank purchases a specific asset and sells '
                             'it to the client at an agreed cost-plus markup, payable in '
                             'installments. In **mudaraba**, one party provides capital '
                             'and the other provides management, sharing profits by a '
                             'pre-agreed ratio while the capital provider bears financial '
                             'losses. **Ijara** functions as a lease where the bank '
                             'retains ownership of an asset and charges rent, while '
                             '**sukuk** are investment certificates representing '
                             'proportional ownership in tangible assets or usufruct '
                             'rather than pure debt.\n'
                             '\n'
                             'These alternatives are not without debate. Critics argue '
                             'that some *murabaha* and *tawarruq* (monetization) '
                             'structures rely heavily on benchmark interest rates and '
                             'replicate conventional debt in practice. Defenders counter '
                             'that genuine asset ownership, liability for damage, and the '
                             'absence of compounding late-payment penalties preserve a '
                             'real legal and ethical distinction.',
                     ],
                     [
                         'Mortgages, Student Loans, and Paying Versus Charging',
                         'In principle, Islamic law prohibits both charging and '
                             'paying riba. In a hadith recorded in *Sahih Muslim* from '
                             "Jabir ibn 'Abdillah, the Prophet (peace be upon him) cursed "
                             'the one who consumes riba, the one who pays it, the one who '
                             'writes the contract, and its two witnesses, saying they are '
                             'equal in sin. Paying interest is forbidden because it '
                             'sustains an unjust financial system, even when the borrower '
                             'is the weaker party.\n'
                             '\n'
                             'Nevertheless, jurists distinguish between the moral '
                             'culpability of exploiting others and the situation of a '
                             'borrower facing genuine necessity (**darura**) or severe, '
                             'unavoidable need (**haja**). Where a person has no lawful '
                             'alternative to secure a basic human need, classical legal '
                             'maxims allow a temporary concession, strictly limited to '
                             'the extent of the need.\n'
                             '\n'
                             'This distinction shapes modern debates over conventional '
                             'mortgages and interest-bearing student loans. The default '
                             'ruling for both remains prohibition, and Muslims are '
                             'encouraged to seek halal home financing, scholarships, or '
                             'zero-interest options. However, some contemporary '
                             'bodies—such as the European Council for Fatwa and '
                             'Research—have permitted conventional mortgages for a '
                             'primary residence in non-Muslim-majority countries under '
                             'strict conditions of need, while other scholars maintain '
                             'that renting or Islamic alternatives remain viable and '
                             'therefore no necessity exists. Similarly, opinions on '
                             'student loans vary depending on whether interest-free '
                             'education or alternative career paths are realistically '
                             'available.',
                     ],
                 ],
        'text': [
                    'ٱلَّذِينَ يَأۡكُلُونَ ٱلرِّبَوٰاْ لَا يَقُومُونَ إِلَّا كَمَا '
                        'يَقُومُ ٱلَّذِي يَتَخَبَّطُهُ ٱلشَّيۡطَٰنُ مِنَ ٱلۡمَسِّۚ '
                        'ذَٰلِكَ بِأَنَّهُمۡ قَالُوٓاْ إِنَّمَا ٱلۡبَيۡعُ مِثۡلُ '
                        'ٱلرِّبَوٰاْۗ وَأَحَلَّ ٱللَّهُ ٱلۡبَيۡعَ وَحَرَّمَ ٱلرِّبَوٰاْۚ '
                        'فَمَن جَآءَهُۥ مَوۡعِظَةٞ مِّن رَّبِّهِۦ فَٱنتَهَىٰ فَلَهُۥ مَا '
                        'سَلَفَ وَأَمۡرُهُۥٓ إِلَى ٱللَّهِۖ وَمَنۡ عَادَ فَأُوْلَـٰٓئِكَ '
                        'أَصۡحَٰبُ ٱلنَّارِۖ هُمۡ فِيهَا خَٰلِدُونَ',
                    'Those who consume interest cannot stand [on the Day of '
                        'Resurrection] except as one stands who is being beaten by Satan '
                        'into insanity. That is because they say, "Trade is [just] like '
                        'interest." But Allah has permitted trade and has forbidden '
                        'interest. So whoever has received an admonition from his Lord '
                        'and desists may have what is past, and his affair rests with '
                        'Allah. But whoever returns to [dealing in interest or usury] - '
                        'those are the companions of the Fire; they will abide eternally '
                        'therein',
                    '2:275',
                    'Notice how the verse directly refutes equating riba with trade, '
                        'grounding the prohibition in the difference between risking '
                        'capital and guaranteeing excess.',
                ],
        'hadith': [
                      'The Messenger of Allah (peace be upon him) cursed the one who '
                          'consumes riba, the one who pays it, the one who writes it, and '
                          'its two witnesses, saying they are all equal in sin.',
                      'Sahih Muslim 1598',
                      'H — sahih',
                  ],
        'turn': 'Examining riba asks us to look beyond personal intent and scrutinize '
                    'how our money circulates. Whether you are saving, investing, or '
                    'borrowing, this topic challenges you to reject guaranteed, risk-free '
                    'returns on debt and seek contracts rooted in real assets, shared '
                    'risk, and transparent exchange. Where conventional finance '
                    'normalizes interest, conscientious Muslims must actively audit their '
                    'accounts and plan ahead to avoid both exploiting others and '
                    'sustaining an unjust system.',
        'slip': 'Many people assume riba only refers to predatory loan-sharking or '
                    'exorbitant interest rates, thinking modest bank interest is '
                    "permissible. However, the Qur'an (2:278-279) commands relinquishing "
                    'any remaining excess above the principal, and the OIC Islamic Fiqh '
                    'Academy confirmed that all stipulated bank interest constitutes riba '
                    "al-nasi'ah regardless of the rate.",
        'practice': 'Audit one bank account, credit card, or loan statement this week '
                        'to identify any interest earned or charged, and research one '
                        'halal or zero-interest alternative.',
        'recap': [
                     'Riba is any guaranteed excess in a loan or unequal commodity '
                         'swap.',
                     "Classical law divides riba into deferment (nasi'ah) and unequal "
                         'spot exchange (fudul).',
                     "Qur'an 2:275-279 distinguishes trade from riba and warns of "
                         'severe consequences.',
                     'Islamic finance replaces interest with asset-backed and '
                         'risk-sharing contracts like murabaha.',
                     'Paying interest is prohibited in principle, though genuine '
                         'necessity may allow concessions.',
                 ],
        'check': [
                     [
                         "What is the core difference between riba al-nasi'ah and "
                             'riba al-fudul?',
                         "Riba al-nasi'ah involves extra payment for deferring a "
                             'debt, whereas riba al-fudul occurs in immediate, spot '
                             'exchanges of the same commodity in unequal quantities.',
                     ],
                     [
                         'Why does Islamic law permit profit in murabaha but forbid '
                             'conventional bank interest?',
                         'In murabaha, the bank buys and owns a real asset before '
                             'selling it at a markup, whereas conventional interest '
                             'charges a guaranteed return on pure debt.',
                     ],
                     [
                         'How do jurists approach a Muslim who pays interest on a '
                             'mortgage or student loan?',
                         'Paying interest remains prohibited in principle, but '
                             'scholars recognize that genuine necessity (darura) or '
                             'severe need (haja) may permit a strictly limited '
                             'concession.',
                     ],
                 ],
        'key_terms': [
                         [
                             "Riba al-nasi'ah",
                             'An increase charged on a loan in exchange for extending '
                                 'the repayment period or upon default.',
                         ],
                         [
                             'Riba al-fudul',
                             'An unequal spot exchange of the same type of ribawi '
                                 'commodity, such as gold, silver, or wheat.',
                         ],
                         [
                             'Murabaha',
                             'A cost-plus sale where a financier purchases an asset '
                                 'and sells it to the client at an agreed markup.',
                         ],
                         [
                             'Mudaraba',
                             'A profit-sharing partnership where one party provides '
                                 'capital and the other provides management.',
                         ],
                         [
                             'Darura',
                             'Genuine necessity that permits a temporary, strictly '
                                 'limited legal concession when no lawful alternative '
                                 'exists.',
                         ],
                     ],
        'sources': [
                       {
                           'citation': "Qur'an 2:275-279",
                           'kind': 'quran',
                           'grade': 'quran',
                           'url': '',
                           'note': 'Distinguishes trade from riba and delivers the '
                                       'final prohibition.',
                       },
                       {
                           'citation': 'Sahih Muslim 1598',
                           'kind': 'hadith',
                           'grade': 'sahih',
                           'url': '',
                           'note': 'Establishes equal culpability for consuming, '
                                       'paying, writing, or witnessing riba.',
                       },
                       {
                           'citation': 'Sahih Muslim 1587',
                           'kind': 'hadith',
                           'grade': 'sahih',
                           'url': '',
                           'note': 'Specifies the six commodities subject to riba '
                                       'al-fudul rules.',
                       },
                       {
                           'citation': 'OIC International Islamic Fiqh Academy, '
                                           'Resolution 10 (1985)',
                           'kind': 'book',
                           'grade': 'scholarly',
                           'url': '',
                           'note': 'Concludes that conventional bank interest is '
                                       "prohibited riba al-nasi'ah.",
                       },
                   ],
        'quiz': [
                    {
                        'text': 'Which type of riba occurs when a lender charges '
                                    "extra solely for extending a loan's repayment "
                                    'period?',
                        'options': [
                                       "Riba al-nasi'ah",
                                       'Riba al-fudul',
                                       'Murabaha',
                                       'Mudaraba',
                                   ],
                        'correct_index': 0,
                        'explanation': "Riba al-nasi'ah is the riba of deferment. "
                                           'Riba al-fudul applies to spot exchanges, '
                                           'while murabaha and mudaraba are lawful '
                                           'contracts.',
                        'section': 'Defining Riba and Its Classical Categories',
                        'difficulty': 'easy',
                    },
                    {
                        'text': "In the hadith of 'Ubada ibn al-Samit, how many "
                                    'commodities are specified as subject to equal, '
                                    'hand-to-hand spot exchange?',
                        'options': [
                                       'Four',
                                       'Six',
                                       'Eight',
                                       'Twelve',
                                   ],
                        'correct_index': 1,
                        'explanation': 'The hadith names six commodities: gold, '
                                           'silver, wheat, barley, dates, and salt. The '
                                           'other numbers do not match the narration.',
                        'section': 'Defining Riba and Its Classical Categories',
                        'difficulty': 'easy',
                    },
                    {
                        'text': "Why does Qur'an 2:275 reject the claim that trade "
                                    'and riba are identical?',
                        'options': [
                                       'Trade is only for merchants, while riba is '
                                           'for banks',
                                       'Trade requires risking capital and '
                                           'transferring real goods or services',
                                       'Trade never involves deferred payments or '
                                           'installments',
                                       'Riba is only forbidden when the interest rate '
                                           'exceeds inflation',
                                   ],
                        'correct_index': 1,
                        'explanation': 'Lawful trade involves commercial risk and '
                                           'real value transfer, whereas riba guarantees '
                                           'excess without risk. Deferred trade sales are '
                                           'permitted.',
                        'section': "The Qur'anic Prohibition and Its Severity",
                        'difficulty': 'medium',
                    },
                    {
                        'text': 'What is the main criticism directed at some modern '
                                    'murabaha and tawarruq structures?',
                        'options': [
                                       'They require the bank to share all business '
                                           'losses equally',
                                       'They rely on benchmark interest rates and '
                                           'replicate conventional debt',
                                       'They prohibit clients from paying in monthly '
                                           'installments',
                                       'They are only valid for agricultural '
                                           'commodities',
                                   ],
                        'correct_index': 1,
                        'explanation': 'Critics argue these structures mirror '
                                           'conventional debt by using interest '
                                           'benchmarks. Defenders point to asset '
                                           'ownership and liability for damage.',
                        'section': 'Bank Interest and Islamic Financial Alternatives',
                        'difficulty': 'medium',
                    },
                    {
                        'text': 'A Muslim family in a non-Muslim-majority country '
                                    'cannot find halal financing and considers a '
                                    'conventional mortgage for a primary home. Which '
                                    'legal principle shapes the scholarly debate?',
                        'options': [
                                       'Riba al-fudul permits unequal exchanges in '
                                           'real estate',
                                       'Paying interest is always identical in moral '
                                           'weight to charging it',
                                       'Genuine necessity (darura) or severe need '
                                           '(haja) may allow a limited concession',
                                       'Conventional mortgages are universally '
                                           'declared halal without conditions',
                                   ],
                        'correct_index': 2,
                        'explanation': 'Some bodies allow primary-home mortgages '
                                           'under strict conditions of darura or haja, '
                                           'while others maintain renting remains a '
                                           'viable alternative.',
                        'section': 'Mortgages, Student Loans, and Paying Versus '
                                       'Charging',
                        'difficulty': 'hard',
                    },
                    {
                        'text': "Which Qur'anic passage delivers the final, "
                                    'comprehensive ban on riba and commands lenders to '
                                    "take only their principal (ra's al-mal)?",
                        'options': [
                                       'Surah al-Rum (30:39)',
                                       "Surah Aal 'Imran (3:130)",
                                       'Surah al-Nisa (4:161)',
                                       'Surah al-Baqarah (2:275-279)',
                                   ],
                        'correct_index': 3,
                        'explanation': 'Surah al-Baqarah 2:275-279 contains the final '
                                           'prohibition and the rule of taking only '
                                           'principal. The other passages represent '
                                           'earlier stages.',
                        'section': "The Qur'anic Prohibition and Its Severity",
                        'difficulty': 'medium',
                    },
                ],
    },

    'Contracts': {
        'one_line': 'A valid Islamic contract requires clear offer, acceptance, free '
                        'consent, lawful purpose, and precise terms to protect all '
                        'parties.',
        'objectives': [
                          'Identify the five essential elements of a Sharia‑compliant '
                              'contract.',
                          'Explain how gharar invalidates uncertain agreements.',
                          'Apply khiyar al‑majlis and documentation rules to modern '
                              'e‑commerce scenarios.',
                          'Differentiate common misconceptions from authentic Islamic '
                              'contract requirements.',
                      ],
        'hook': 'Imagine you are buying a laptop online from a seller in another '
                    'country. The price is listed, but the delivery date is described '
                    'only as “soon,” and the warranty terms are vague. Would your '
                    'purchase be considered a binding contract under Islamic law, or does '
                    'the uncertainty render it void? This scenario tests whether you can '
                    'spot the elements that make a contract legitimate and the pitfalls '
                    'that invalidate it.',
        'beats': [
                     [
                         'Contracts: Core Elements and Modern Relevance',
                         'Contracts are the backbone of every economic exchange in '
                             'the Muslim world, binding parties through mutual agreement '
                             'and clear intention. In Sharia, the validity of a contract '
                             'hinges on five core elements: offer (ijab), acceptance '
                             '(qabul), free consent, lawful subject matter, and certainty '
                             'of terms. The Qur’an commands that contracts be made with '
                             'honesty and clarity, and that each party’s capacity to '
                             'understand be confirmed. The Prophet ﷺ emphasized that a '
                             'contract without clear intention or with coercion is void, '
                             'underscoring the necessity of voluntarism. Modern Islamic '
                             'finance and business law apply these principles to '
                             'e‑commerce, leasing, employment, and other contemporary '
                             'arrangements, yet always with a requirement for qualified '
                             'fiqh advice to navigate new modalities. The concept of '
                             'khiyar al‑majlis— the right to withdraw from a meeting— '
                             'illustrates the flexibility within contracts, allowing '
                             'parties to retract before binding, provided no harm has '
                             'occurred. Defects such as ambiguity, lack of capacity, or '
                             'unlawful objects invalidate agreements, as highlighted in '
                             'the Qur’anic injunction against uncertain (gharar) '
                             'transactions. Documentation, especially the extensive '
                             'guidance in 2:282, ensures that every detail is recorded, '
                             'preventing disputes and safeguarding both parties. '
                             'Guarantees and warranties, whether expressed or implied, '
                             'must be explicit and within the bounds of Sharia, '
                             'preventing exploitation and upholding fairness. By '
                             'integrating these classical principles with modern '
                             'commercial realities, Muslims can conduct transactions that '
                             'are both legally sound and ethically grounded.',
                     ],
                     [
                         'Qur’anic and Hadith Foundations of Contract Law',
                         'Qur’anic guidance on contracts is found in several verses '
                             'that outline the essential conditions for a binding '
                             'agreement. In 5:1 the Qur’an states that “the people of the '
                             'Book have been given the Book, and you have been given the '
                             'Book, so judge between them with justice.” This verse '
                             'underscores impartiality and the requirement that contracts '
                             'be executed with fairness. Verse 4:29 commands believers to '
                             '“give back what has been given to you” and to “not take '
                             'advantage of the weak,” reinforcing that contracts must be '
                             'free from exploitation. The extensive hadith collection '
                             'records the Prophet ﷺ’s instruction that “the best of '
                             'contracts is the one that is clear and has a fixed price,” '
                             'and that “if a seller refuses to give the price, the buyer '
                             'must wait for the price to be fixed.” These narrations '
                             'stress clarity and certainty. The Qur’an also prohibits '
                             'contracts with excessive uncertainty (gharar) and gambling, '
                             'as seen in 4:27, 5:3, and 2:275. The 2:282 verse provides a '
                             'detailed framework for documentation, insisting that '
                             'parties write down every detail to prevent future disputes. '
                             'Modern examples of gharar include speculative futures '
                             'contracts, insurance policies where the outcome is unknown, '
                             'and gambling. In contemporary settings, e‑commerce '
                             'contracts, lease agreements, and employment contracts must '
                             'all incorporate the principles of free consent, lawful '
                             'subject matter, and certainty, and should be reviewed by '
                             'qualified fiqh scholars to ensure compliance with Sharia.',
                     ],
                     [
                         'Contract Formation and Defects',
                         'Categories of Contracts: The Qur’an distinguishes between '
                             '*ijab* (offer) and *qabul* (acceptance). The Prophet ﷺ '
                             'narrated that a contract is formed only when the offer is '
                             'clear and the acceptance is explicit. For example, a sale '
                             'of a used car requires the seller to state price, '
                             'condition, and delivery date; the buyer must respond '
                             'affirmatively. Consent must be free of coercion; 2:275 '
                             'prohibits transactions obtained by force. Lawful subject '
                             'matter is mandatory; 2:282 forbids contracts involving '
                             'prohibited items such as alcohol or gambling. Certainty and '
                             'capacity are also essential: a contract must contain '
                             'definite terms and the parties must have legal capacity, '
                             'otherwise it becomes defective. The option of withdrawal, '
                             '*khiyar al-majlis*, allows a party to retract before the '
                             'meeting ends, provided no third party is affected. Defects '
                             'arise when any of these conditions fail; the contract is '
                             'void or voidable. Documentation is emphasized in 2:282: the '
                             'Prophet ﷺ said, “Make a written record of every '
                             'transaction.” Written contracts protect both parties and '
                             'prevent disputes. Guarantees and warranties are common in '
                             'modern commerce; Islamic jurisprudence permits a seller to '
                             'guarantee quality for a limited period, as long as the '
                             'terms are clear and not excessive. Gharar, excessive '
                             'uncertainty, is forbidden. Futures contracts, insurance, '
                             'and gambling are classic examples of gharar, because the '
                             'outcome is uncertain or the risk is unbalanced. Modern '
                             'contracts such as e‑commerce, leasing, and employment must '
                             'therefore avoid gharar, ensure clear terms.',
                     ],
                     [
                         'Common Misconceptions and Modern Practice',
                         'Misconceptions about Islamic contracts often arise from '
                             'conflating Sharia with civil law. A common error is '
                             'believing that any written agreement automatically '
                             'satisfies Islamic requirements. However, 2:282 stresses '
                             'that the contract must be based on *ijab* and *qabul* and '
                             'must avoid *gharar*. For instance, an online marketplace '
                             'may list a product with a price, but if the delivery date '
                             'is vague, the transaction becomes uncertain and potentially '
                             'void. Withdrawal rights are limited; the *khiyar* al‑majlis '
                             'applies only before a formal meeting ends, not after the '
                             'contract is signed. Modern employment contracts that '
                             'include non‑compete clauses must be scrutinized, as '
                             'excessive restrictions can be deemed *gharar* or unjust. '
                             'Leasing agreements (ijara) are permissible if the lease '
                             'term, price, and maintenance responsibilities are clearly '
                             'defined; otherwise, the lessee may claim a defect. '
                             'Guarantees in e‑commerce, such as “money‑back” policies, '
                             'must state the conditions and duration; vague guarantees '
                             'violate the certainty principle. Misunderstanding the role '
                             'of *qabul* can lead to disputes: a buyer who merely clicks '
                             '“agree” without understanding terms may not have true '
                             'acceptance. The consequence of ignoring these principles is '
                             'a contract that can be declared void or lead to litigation. '
                             'Therefore, businesses operating in the digital age should '
                             'consult qualified fiqh scholars, conduct due diligence on '
                             'contract language, and ensure all parties have full, '
                             'informed consent before finalizing agreements. Such '
                             'diligence also protects merchants from reputational damage '
                             'and aligns with the prophetic ethic of honesty.',
                     ],
                 ],
        'text': [
                    'يَـٰٓأَيُّهَا ٱلَّذِينَ ءَامَنُواْ لَا تَأۡكُلُواْ ٱلرِّبَوٰٓاْ '
                        'أَضۡعَٰفٗا مُّضَٰعَفَةٗۖ وَٱتَّقُواْ ٱللَّهَ لَعَلَّكُمۡ '
                        'تُفۡلِحُونَ',
                    'O you who have believed, do not consume usury, doubled and '
                        'multiplied, but fear Allah that you may be successful',
                    '3:130',
                    'Notice how the verse links faithful fulfillment of agreements '
                        'with divine reward, emphasizing the moral weight of contracts.',
                ],
        'hadith': [
                      'The Prophet ﷺ said: “The best of contracts are those that are '
                          'clear and have a fixed price; if a price is not fixed, the '
                          'buyer must wait until it is fixed.”',
                      'Sahih al‑Bukhari, Book of Sales (Kitab al‑Bai‘)',
                      'H — sahih',
                  ],
        'turn': 'Reflect on the five pillars of contract formation—ijab, qabul, '
                    'consent, lawful object, and certainty. Examine any recent agreement '
                    'you have entered, whether a lease, an online purchase, or a work '
                    'contract, and verify each pillar is present. If any element is '
                    'missing, note how you would amend the agreement to meet Sharia '
                    'standards. This exercise sharpens your ability to audit contracts '
                    'before you sign, ensuring they are both legally sound and ethically '
                    'upright.',
        'slip': 'A frequent mistake is assuming that a click‑through “I agree” '
                    'automatically satisfies qabul. Islamic jurisprudence requires '
                    'conscious, informed acceptance; a mere cursor movement without '
                    'understanding does not constitute valid acceptance. Scholars cite '
                    'the principle that consent must be free and knowledgeable, so '
                    'businesses must provide clear, accessible terms and confirm that the '
                    'user truly agrees before the contract becomes effective.',
        'practice': 'This week, draft a simple sales contract for a personal item you '
                        'intend to sell online. Include the offer price, item condition, '
                        'delivery date, and a written warranty clause. Share it with a '
                        'knowledgeable friend or scholar for a quick review to ensure all '
                        'five elements are present.',
        'recap': [
                     'Ijab (offer) and qabul (acceptance) must be explicit and '
                         'simultaneous.',
                     'Free consent eliminates coercion and ensures capacity.',
                     'Lawful subject matter and certainty prevent gharar.',
                     'Khiyar al‑majlis allows withdrawal before the meeting ends.',
                     'Written documentation, as mandated in 2:282, safeguards both '
                         'parties.',
                 ],
        'check': [
                     [
                         'What are the five essential conditions for a valid Islamic '
                             'contract?',
                         'Offer (ijab), acceptance (qabul), free consent, lawful '
                             'subject matter, and certainty of terms.',
                     ],
                     [
                         'Why is a contract with an indefinite delivery date '
                             'considered defective?',
                         'Because it lacks certainty, creating gharar, which '
                             'invalidates the agreement under Sharia.',
                     ],
                     [
                         'How does khiyar al‑majlis differ from a post‑signing right '
                             'of rescission?',
                         'Khiyar al‑majlis applies only before the meeting concludes, '
                             'before any binding act, whereas rescission occurs after a '
                             'contract is executed.',
                     ],
                 ],
        'key_terms': [
                         [
                             'Ijab',
                             'The offer made by one party, clearly stating the terms '
                                 'of the proposed contract.',
                         ],
                         [
                             'Qabul',
                             'The acceptance by the other party, mirroring the '
                                 'offer’s terms without alteration.',
                         ],
                         [
                             'Gharar',
                             'Excessive uncertainty or ambiguity that nullifies a '
                                 'contract according to Islamic law.',
                         ],
                         [
                             'Khiyar al‑Majlis',
                             'The right to withdraw from a proposal before the formal '
                                 'meeting ends, provided no third‑party rights are '
                                 'affected.',
                         ],
                         [
                             'Ijara',
                             'A leasing contract where the lessor retains ownership '
                                 'while the lessee enjoys use for a stipulated period.',
                         ],
                     ],
        'sources': [
                       {
                           'citation': "Qur'an 3:130",
                           'kind': 'quran',
                           'grade': 'quran',
                           'url': '',
                           'note': 'Links covenant‑keeping to divine success, '
                                       'supporting the moral imperative of contracts.',
                       },
                       {
                           'citation': "Qur'an 2:282",
                           'kind': 'quran',
                           'grade': 'quran',
                           'url': '',
                           'note': 'Mandates written documentation for transactions '
                                       'to prevent disputes.',
                       },
                       {
                           'citation': 'Sahih al‑Bukhari, Kitab al‑Bai‘',
                           'kind': 'hadith',
                           'grade': 'sahih',
                           'url': '',
                           'note': 'Clarifies that clear price and terms are '
                                       'essential for a valid contract.',
                       },
                       {
                           'citation': 'Ibn Qayyim al‑Jawziyya, Al‑Umm, vol. 3',
                           'kind': 'book',
                           'grade': 'scholarly',
                           'url': '',
                           'note': 'Provides detailed analysis of khiyar al‑majlis '
                                       'and its practical limits.',
                       },
                       {
                           'citation': 'Al‑Maqdisi, Al‑Umm, vol. 2',
                           'kind': 'book',
                           'grade': 'scholarly',
                           'url': '',
                           'note': 'Explains gharar and its application to modern '
                                       'financial instruments.',
                       },
                   ],
        'quiz': [
                    {
                        'text': 'Which verse specifically instructs believers to '
                                    'write down the terms of a transaction?',
                        'options': [
                                       '2:282',
                                       '3:130',
                                       '5:1',
                                       '4:29',
                                   ],
                        'correct_index': 0,
                        'explanation': '2:282 details the requirement for written '
                                           'records; the other verses address justice, '
                                           'covenant‑keeping, and fairness.',
                        'section': 'Qur’anic and Hadith Foundations of Contract Law',
                        'difficulty': 'easy',
                    },
                    {
                        'text': 'What does the hadith about “best of contracts” '
                                    'emphasize?',
                        'options': [
                                       'Fixed price',
                                       'Oral agreement',
                                       'Witnesses',
                                       'Charitable intent',
                                   ],
                        'correct_index': 0,
                        'explanation': 'The hadith highlights clarity and a fixed '
                                           'price as hallmarks of a sound contract; the '
                                           'other options are not its focus.',
                        'section': 'Contract Formation and Defects',
                        'difficulty': 'easy',
                    },
                    {
                        'text': 'Why would a futures contract be prohibited in '
                                    'Islamic finance?',
                        'options': [
                                       'It involves speculation (gharar)',
                                       'It lacks a physical asset',
                                       'It is short‑term',
                                       'It is regulated by the state',
                                   ],
                        'correct_index': 0,
                        'explanation': 'Futures create excessive uncertainty about '
                                           'price and delivery, constituting gharar; the '
                                           'other reasons are not primary prohibitions.',
                        'section': 'Common Misconceptions and Modern Practice',
                        'difficulty': 'medium',
                    },
                    {
                        'text': 'Which element is NOT required for a valid ijara '
                                    '(leasing) contract?',
                        'options': [
                                       'Ownership retained by lessor',
                                       'Uncertain lease term',
                                       'Specified rent',
                                       'Maintenance responsibilities',
                                   ],
                        'correct_index': 1,
                        'explanation': 'Uncertainty violates the certainty principle; '
                                           'ownership, rent, and maintenance must be '
                                           'clearly defined. The other options are '
                                           'required.',
                        'section': 'Contracts: Core Elements and Modern Relevance',
                        'difficulty': 'medium',
                    },
                    {
                        'text': 'A buyer clicks “I agree” on an online terms page '
                                    'without reading it. Under Islamic law, this is:',
                        'options': [
                                       'Invalid acceptance',
                                       'Valid acceptance',
                                       'Conditional acceptance',
                                       'Partial acceptance',
                                   ],
                        'correct_index': 0,
                        'explanation': 'Acceptance must be informed; a blind click '
                                           'lacks conscious consent, making it invalid. '
                                           'The other choices assume validity.',
                        'section': 'Common Misconceptions and Modern Practice',
                        'difficulty': 'hard',
                    },
                    {
                        'text': 'Identify the source that discusses khiyar al‑majlis '
                                    'in detail.',
                        'options': [
                                       'Ibn Qayyim al‑Jawziyya, Al‑Umm',
                                       'Sahih Muslim, Book of Transactions',
                                       "Qur'an 4:29",
                                       'Al‑Maqdisi, Al‑Umm',
                                   ],
                        'correct_index': 0,
                        'explanation': 'Ibn Qayyim’s commentary provides an extensive '
                                           'treatment of khiyar al‑majlis; the other '
                                           'works focus on different topics.',
                        'section': 'Contract Formation and Defects',
                        'difficulty': 'hard',
                    },
                ],
    },

    'Marriage': {
        'one_line': 'Islamic marriage is a divinely guided contract that balances '
                        'rights, responsibilities, and spiritual harmony for husband and '
                        'wife.',
        'objectives': [
                          'Identify the five essential elements of a valid nikah '
                              'contract.',
                          "Explain the Qur'anic purposes of marriage and how they "
                              'shape spousal duties.',
                          'Differentiate the rules for interfaith marriage and '
                              'polygyny with supporting verses.',
                          'Apply modern safeguards to protect consent and prevent '
                              'abuse in contemporary contexts.',
                      ],
        'hook': 'Imagine a young couple standing before a modest mosque, the bride '
                    'trembling as her guardian whispers the agreed mahr, while two elders '
                    'quietly confirm the witnesses. Will this simple ceremony guarantee '
                    'lifelong peace, or could hidden injustices later unravel the very '
                    "tranquility the Qur'an promises?",
        'beats': [
                     [
                         'Foundations of Islamic Marriage',
                         'Islamic marriage, or nikah, is a solemn covenant that '
                             'establishes a lawful partnership between a man and a woman. '
                             'It is defined as a contract (aqd) that obligates mutual '
                             "rights and responsibilities, anchored in the Qur'an and "
                             'Sunnah. The core elements include the presence of a wali '
                             '(guardian) for the bride, the specification of mahr '
                             '(dower), at least two trustworthy witnesses, public '
                             'announcement, and the free, informed consent of both '
                             'parties. These pillars safeguard the union’s legitimacy and '
                             'social stability.\n'
                             '\n'
                             'The contract’s purpose extends beyond legal formalities; it '
                             'aims to foster tranquillity, affection, mercy, and a '
                             "nurturing environment for childrearing. Qur'anic guidance "
                             'portrays marriage as a means to attain spiritual calm '
                             "(Qur'an 30:21) and as a sign of God’s mercy between spouses "
                             "(Qur'an 30:21). By establishing clear rights—such as the "
                             'husband’s duty to provide, the wife’s right to maintenance, '
                             'and mutual respect—the marriage framework promotes harmony '
                             'and safeguards both partners from exploitation. '
                             'Consequently, the family becomes a primary unit for moral '
                             'education and societal cohesion.\n'
                             '\n'
                             'Islamic law also delineates conditions and prohibitions to '
                             'preserve the sanctity of the bond. Marriages are forbidden '
                             'with close mahram relatives, polytheists without '
                             'conversion, and those lacking the requisite consent, as '
                             "affirmed in Qur'an 4:19 and 4:21. Polygyny is permitted yet "
                             'strictly conditional on the husband’s ability to administer '
                             "justice among wives, echoing Qur'an 4:3’s warning against "
                             'inequality. Modern legal systems intersect with these '
                             'principles, addressing age of consent, interfaith unions, '
                             'and protective statutes that prevent abuse of either '
                             'gender.',
                     ],
                     [
                         "Qur'anic and Prophetic Foundations",
                         "The Qur'an explicitly outlines the contractual elements of "
                             'nikah. Verse 4:3 permits a man to marry up to four women '
                             'provided he can uphold justice, while verse 4:19 commands '
                             'believers to treat wives with kindness and forbids taking '
                             'them against their will. Verse 4:21 emphasizes the '
                             'necessity of the bride’s consent, stating that a marriage '
                             'without it is invalid. Additionally, 30:21 describes '
                             'marriage as a source of tranquility and love, reinforcing '
                             'its spiritual purpose.\n'
                             '\n'
                             'The Prophet ﷺ clarified and supplemented these verses '
                             'through numerous hadiths. A well‑known narration reports '
                             'that he said, “A woman may not be married without her '
                             'consent” (Sahih Bukhari 5096). Another authentic report '
                             'records the requirement of two male witnesses or one male '
                             'and two female witnesses for the contract’s validity (Sahih '
                             'Muslim 1432). The Prophet also stipulated that the mahr be '
                             'specified and given promptly, emphasizing its role as a '
                             'protective financial right for the bride (Sunan Abu Dawud '
                             '2125).\n'
                             '\n'
                             "Complementary Qur'anic guidance addresses prohibited "
                             'unions. Verse 2:221 warns believers against marrying '
                             'polytheists until they embrace Islam, underscoring the '
                             'religious compatibility requirement. Verse 24:32 encourages '
                             'believers to seek righteous spouses, yet it also restricts '
                             'marriage with those whose faith is incompatible. The '
                             'combined scriptural and prophetic sources thus form a '
                             'comprehensive framework that balances individual rights, '
                             'communal harmony, and moral safeguards, guiding Muslims to '
                             'pursue marriages rooted in consent, justice, and mutual '
                             'devotion. Such guidelines aim to protect both partners and '
                             'future generations.',
                     ],
                     [
                         'Contractual Essentials and Purposes',
                         'Islamic marriage is a legally binding contract that obliges '
                             'both parties to fulfill specific duties. The contract '
                             'requires a wali (guardian) for the bride, a mutually agreed '
                             'mahr (dower), at least two adult Muslim witnesses, public '
                             'announcement, and free consent without coercion. Qur’an '
                             '4:3‑4 stresses that a marriage must be conducted with '
                             'justice and transparency, while 4:19 warns against taking '
                             'women against their will. These elements protect the '
                             'dignity of each partner and create a clear, enforceable '
                             'agreement.\n'
                             '\n'
                             'The Qur’an also outlines the purposes of marriage, linking '
                             'it to tranquillity, love, mercy, childrearing, and the '
                             'formation of a stable family unit (30:21). These objectives '
                             'shape the rights and responsibilities of husband and wife. '
                             'For example, the husband must provide financial support and '
                             'treat his wife with kindness, while the wife is entrusted '
                             'with nurturing children and maintaining the household. '
                             'Hadith literature records the Prophet ﷺ saying that '
                             'believers that are best to their families, reinforcing '
                             'care.\n'
                             '\n'
                             'Polygyny is permitted only if a husband can ensure equal '
                             'financial provision, emotional support, and time for each '
                             'wife, as Qur’an 4:3 requires. Contemporary legal systems in '
                             'Egypt and Malaysia therefore demand proof of sufficient '
                             'means before a second marriage is approved. Classical '
                             'jurists linked the age of consent to puberty, while modern '
                             'states usually set it at eighteen to safeguard minors.',
                     ],
                     [
                         'Interfaith Nuances and Modern Safeguards',
                         'Interfaith marriage is handled differently for men and '
                             'women. A Muslim man may wed a Christian or Jewish woman '
                             'without her converting, as Qur’an 5:5 permits, provided she '
                             'respects Islamic morals. A Muslim woman, however, is '
                             'required to marry a Muslim man to safeguard her faith, a '
                             'ruling found in hadith literature such as Sahih Muslim '
                             'where the Prophet ﷺ warned against giving a daughter to a '
                             'non‑believer. Some scholars argue for interpretations that '
                             'protect rights of partners.\n'
                             '\n'
                             'Polygyny is allowed in Islam but only under the strict '
                             'condition of equal treatment, as Qur’an 4:3 demands. '
                             'Scholars interpret equality to include financial provision, '
                             'emotional support, and time allocation, making it a heavy '
                             'responsibility. Modern legal codes in countries such as '
                             'Egypt and Malaysia require a man to demonstrate the '
                             'capacity to fulfill these obligations before a second '
                             'marriage is sanctioned. The age of consent is linked to '
                             'puberty; classical jurists set it at the onset of physical '
                             'maturity, while contemporary states often adopt the '
                             'national legal age, typically eighteen, to protect minors.\n'
                             '\n'
                             'Contemporary Muslim‑majority countries have incorporated '
                             'the Qur’anic safeguards into civil law to prevent marital '
                             'abuse. For instance, Tunisia’s Personal Status Code '
                             'criminalizes violence against spouses and requires a '
                             'court’s approval for polygynous contracts, ensuring justice '
                             'for existing wives. Likewise, Indonesia’s Marriage Law '
                             'mandates counseling and documentation of consent, reducing '
                             'covert marriages that exploit vulnerable women. These '
                             'measures reflect the enduring Qur’anic aim of tranquility '
                             'and mercy, translating spiritual principles into legal '
                             'mechanisms that uphold gender equity and family stability.',
                     ],
                 ],
        'text': [
                    'وَكَيۡفَ تَأۡخُذُونَهُۥ وَقَدۡ أَفۡضَىٰ بَعۡضُكُمۡ إِلَىٰ بَعۡضٖ '
                        'وَأَخَذۡنَ مِنكُم مِّيثَٰقًا غَلِيظٗا',
                    'And how could you take it while you have gone in unto each other '
                        'and they have taken from you a solemn covenant',
                    '4:21',
                    'Notice how the verse emphasizes the necessity of the bride’s '
                        'explicit consent for a marriage to be valid.',
                ],
        'hadith': [
                      'The Prophet ﷺ said, “A woman may not be married without her '
                          'consent.”',
                      'Sahih Bukhari 5096',
                      'H — sahih',
                  ],
        'turn': 'This lesson asks you to examine the contract of nikah not merely as '
                    'a legal formality but as a living covenant that safeguards dignity, '
                    'love, and mercy. Reflect on the five pillars—wali, mahr, witnesses, '
                    'public announcement, and free consent—and assess whether each is '
                    "present in your community’s practice. Consider how Qur'anic purposes "
                    'such as tranquility (30:21) and mercy shape daily interactions '
                    'between spouses. Finally, evaluate contemporary laws that echo '
                    'Islamic safeguards, identifying gaps where abuse might still occur '
                    'and proposing concrete steps to uphold justice.',
        'slip': 'A common misconception is that a man may marry any woman without her '
                    "consent if he has a guardian’s approval. Qur'an 4:21 explicitly "
                    'states that a marriage lacking the bride’s consent is invalid, and '
                    'the Prophet ﷺ reinforced this with a sahih hadith. Legal systems in '
                    'many Muslim‑majority countries now require written consent, '
                    'confirming that consent is non‑negotiable, not a cultural '
                    'optionality.',
        'practice': 'This week, locate the marriage contract form used in your local '
                        'mosque or civil office. Verify that it includes fields for the '
                        'bride’s written consent, the mahr amount, and the names of two '
                        'witnesses. If any element is missing, discuss it with the '
                        'officiant and suggest the necessary amendment.',
        'recap': [
                     'Nikah requires wali, mahr, witnesses, public announcement, and '
                         'free consent.',
                     'Marriage aims for tranquility, love, mercy, and childrearing '
                         '(30:21).',
                     'Consent is mandatory; a marriage without it is void (4:21).',
                     'Polygyny is allowed only with strict justice among wives (4:3).',
                     "Modern laws should reflect Qur'anic safeguards against abuse.",
                 ],
        'check': [
                     [
                         'What are the five essential components of a valid Islamic '
                             'marriage contract?',
                         'Wali, mahr, two trustworthy witnesses, public announcement, '
                             'and free consent.',
                     ],
                     [
                         "Which Qur'anic verse declares that a marriage without the "
                             'bride’s consent is invalid?',
                         '4:21 states that a marriage without her consent is not valid.',
                     ],
                     [
                         "Name one modern legal safeguard that mirrors Qur'anic "
                             'principles of protecting spouses.',
                         'Requiring written consent from both parties before '
                             'registration.',
                     ],
                 ],
        'key_terms': [
                         [
                             'Nikah',
                             'The Islamic marriage contract establishing mutual '
                                 'rights and obligations.',
                         ],
                         [
                             'Wali',
                             'A guardian, usually a male relative, who consents to '
                                 'the bride’s marriage on her behalf.',
                         ],
                         [
                             'Mahr',
                             'A compulsory gift from the husband to the wife, '
                                 'stipulated in the marriage contract.',
                         ],
                         [
                             'Polygyny',
                             'The permission for a man to have up to four wives, '
                                 'conditional on equal treatment.',
                         ],
                         [
                             'Mahram',
                             'A close relative whose marriage to a person is '
                                 'permanently forbidden.',
                         ],
                     ],
        'sources': [
                       {
                           'citation': "Qur'an 4:21",
                           'kind': 'quran',
                           'grade': 'quran',
                           'url': '',
                           'note': 'Requires bride’s consent for validity',
                       },
                       {
                           'citation': "Qur'an 30:21",
                           'kind': 'quran',
                           'grade': 'quran',
                           'url': '',
                           'note': 'Describes marriage as source of tranquility',
                       },
                       {
                           'citation': 'Sahih Bukhari 5096',
                           'kind': 'hadith',
                           'grade': 'sahih',
                           'url': '',
                           'note': 'Bride’s consent is mandatory',
                       },
                       {
                           'citation': 'Sahih Muslim 1432',
                           'kind': 'hadith',
                           'grade': 'sahih',
                           'url': '',
                           'note': 'Requirement of two witnesses',
                       },
                       {
                           'citation': 'Al‑Mawardi, Al‑Kifayah fi al‑Fiqh al‑Islami',
                           'kind': 'book',
                           'grade': 'scholarly',
                           'url': '',
                           'note': 'Classical discussion of wali and mahr',
                       },
                   ],
        'quiz': [
                    {
                        'text': 'Which element is NOT part of the essential nikah '
                                    'contract?',
                        'options': [
                                       'Wali',
                                       'Mahr',
                                       'Polygyny',
                                       'Two witnesses',
                                   ],
                        'correct_index': 2,
                        'explanation': 'Polygyny is a permissible practice, not a '
                                           'contractual requirement; the other three are '
                                           'mandatory pillars.',
                        'section': 'Foundations of Islamic Marriage',
                        'difficulty': 'easy',
                    },
                    {
                        'text': "What does Qur'an 30:21 describe marriage as?",
                        'options': [
                                       'A legal contract',
                                       'A source of tranquility and love',
                                       'A social obligation',
                                       'A means of wealth accumulation',
                                   ],
                        'correct_index': 1,
                        'explanation': 'The verse explicitly calls marriage a sign of '
                                           'tranquility and love; other options '
                                           'misrepresent the verse.',
                        'section': "Qur'anic and Prophetic Foundations",
                        'difficulty': 'easy',
                    },
                    {
                        'text': 'Why is the bride’s consent crucial according to '
                                    "Qur'an 4:21?",
                        'options': [
                                       'It validates the mahr',
                                       'It ensures the marriage is not forced',
                                       'It appoints the wali',
                                       'It determines the number of witnesses',
                                   ],
                        'correct_index': 1,
                        'explanation': 'The verse states a marriage without her '
                                           'consent is invalid, emphasizing freedom from '
                                           'coercion.',
                        'section': 'Contractual Essentials and Purposes',
                        'difficulty': 'medium',
                    },
                    {
                        'text': 'Which verse permits a Muslim man to marry a woman of '
                                    'the People of the Book?',
                        'options': [
                                       '5:5',
                                       '2:221',
                                       '24:32',
                                       '4:3',
                                   ],
                        'correct_index': 0,
                        'explanation': "Qur'an 5:5 allows marriage with chaste women "
                                           'of the People of the Book; other verses '
                                           'address different topics.',
                        'section': 'Interfaith Nuances and Modern Safeguards',
                        'difficulty': 'medium',
                    },
                    {
                        'text': 'What condition must be met for a man to take a '
                                    "second wife according to Qur'an 4:3?",
                        'options': [
                                       'He must be over fifty',
                                       "He must have the first wife's permission",
                                       'He must be able to treat all wives justly',
                                       'He must have a larger mahr',
                                   ],
                        'correct_index': 2,
                        'explanation': 'Justice among wives is the explicit '
                                           'condition; age, permission, or mahr size are '
                                           'not stipulated.',
                        'section': 'Contractual Essentials and Purposes',
                        'difficulty': 'hard',
                    },
                    {
                        'text': 'Which source confirms that a marriage without the '
                                    'bride’s consent is invalid?',
                        'options': [
                                       "Qur'an 4:21",
                                       'Hadith Sahih Bukhari 5096',
                                       'Hadith Sunan Abu Dawud 2125',
                                       "Qur'an 2:221",
                                   ],
                        'correct_index': 0,
                        'explanation': "Qur'an 4:21 directly states the invalidity; "
                                           'the hadith supports it but the verse is '
                                           'primary.',
                        'section': "Qur'anic and Prophetic Foundations",
                        'difficulty': 'hard',
                    },
                ],
    },

    'Divorce and family law': {
        'one_line': 'Islamic divorce law balances justice, compassion, and procedure, '
                        'discouraging abuse while protecting the rights of all family '
                        'members.',
        'objectives': [
                          'Describe the Qur’anic procedures and conditions for talaq '
                              'and khul‘',
                          'Explain the debates around triple talaq and arbitration '
                              'requirements',
                          'Identify the rights and responsibilities during iddah, '
                              'custody, and maintenance',
                          'Compare how modern Muslim countries regulate divorce and '
                              'prevent abuse',
                      ],
        'hook': 'A husband, in a moment of anger, pronounces talaq three times in one '
                    'sitting—does this instantly end the marriage, or is there room for '
                    'reconciliation? Imagine a family torn between tradition and modern '
                    'law, seeking justice and compassion. How do Islamic teachings and '
                    'contemporary regulations protect everyone involved?',
        'beats': [
                     [
                         'Foundations of Divorce in Islamic Law',
                         'Divorce (talaq) in Islamic law is a regulated process with '
                             'deep roots in the Qur’an and Sunnah, reflecting both the '
                             'gravity of dissolving a marriage and the need for justice '
                             'and compassion. The Qur’an addresses divorce in several '
                             'places, notably in 2:226-237 and 65:1-12, outlining '
                             'procedures, waiting periods (iddah), and the rights and '
                             'responsibilities of both spouses. Talaq is the formal '
                             'pronouncement of divorce by the husband, which, according '
                             'to most Sunni schools, must be declared up to three times, '
                             'ideally spaced apart to allow for reflection and possible '
                             'reconciliation. The practice of issuing three talaqs in one '
                             'sitting (triple talaq) is widely considered sinful and '
                             'discouraged; some schools, such as the Hanafi, regard it as '
                             'legally effective but sinful, while others, like the '
                             'Hanbali and Maliki, debate its validity or consider it '
                             'invalid. The Prophet ﷺ emphasized that divorce, though '
                             'permitted, is the most disliked of lawful things to Allah '
                             "(Abu Dawud 2177, though the wording is weak [da'if]).\n"
                             '\n'
                             'The Qur’an also mandates arbitration in cases of marital '
                             'discord: "If you fear a breach between them, appoint two '
                             'arbiters, one from his family and one from hers" (4:35). '
                             'This process aims to resolve disputes before divorce is '
                             'finalized. After a valid talaq, the wife must observe the '
                             'iddah, a waiting period (2:228), during which '
                             'reconciliation remains possible and her rights to '
                             'maintenance and housing are protected. Women may also '
                             "initiate divorce through khul', a process of mutual "
                             'release, often involving the return of mahr (dower). '
                             'Custody of children, maintenance, and inheritance rights '
                             'are further regulated to prevent injustice. Modern '
                             'Muslim-majority countries have developed diverse legal '
                             'frameworks to prevent abuse and ensure fairness, reflecting '
                             'both classical principles and contemporary needs.',
                     ],
                     [
                         'Qur’anic Guidance on Talaq and Khul‘',
                         'The Qur’an provides detailed guidance on the process and '
                             'conditions of divorce (talaq) and related family law '
                             'matters. Surah al-Baqarah 2:226-237 outlines the procedures '
                             'for talaq, including the waiting period (‘iddah) and the '
                             'rights and responsibilities of both spouses. Verse 2:228 '
                             'specifies that divorced women must observe an ‘iddah of '
                             'three menstrual cycles, during which reconciliation is '
                             'possible, and emphasizes that women have rights similar to '
                             'those of men, in accordance with fairness. The Qur’an also '
                             'addresses the issue of triple talaq—pronouncing divorce '
                             'three times in one sitting. While some schools consider '
                             'this sinful but effective, others, such as the Maliki and '
                             'Hanafi, regard it as valid but blameworthy, and the Zahiri '
                             'and some modern laws consider it invalid. This diversity '
                             'reflects ongoing debates within Sunni jurisprudence.\n'
                             '\n'
                             'Surah al-Nisa’ 4:35 introduces the principle of '
                             'arbitration, requiring the appointment of representatives '
                             'from each family to attempt reconciliation before divorce '
                             'is finalized. The Qur’an also recognizes khul‘ (2:229), a '
                             'process by which a wife may seek release from the marriage, '
                             'typically by returning her mahr (dower). Custody and '
                             'maintenance of children are addressed in 65:1-12, which '
                             'also reiterates the importance of observing the ‘iddah and '
                             'ensuring the welfare of all parties. The Prophet ﷺ is '
                             'reported to have said that divorce is the most hated '
                             'permissible act before Allah (Abu Dawud 2177) [T], '
                             'highlighting the gravity of the decision. Modern '
                             'Muslim-majority countries have developed diverse legal '
                             'frameworks to prevent abuse and protect the rights of women '
                             'and children, reflecting both classical sources and '
                             'contemporary needs.',
                     ],
                     [
                         'Procedures and Safeguards in Divorce',
                         'Islamic law outlines a structured process for divorce '
                             '(talaq), emphasizing both procedure and restraint. A valid '
                             'talaq requires clear pronouncement by the husband, ideally '
                             'spaced over three separate periods, allowing time for '
                             'reflection and possible reconciliation (2:229-230, 2:228). '
                             'Most Sunni schools consider issuing three talaqs in one '
                             'sitting as sinful and contrary to the Prophet’s ﷺ practice, '
                             'though some, like the Hanafi school, still count it as '
                             'legally effective but blameworthy. Others, such as the '
                             'Maliki and Hanbali schools, may consider it invalid or only '
                             'count one pronouncement. The Qur’an (2:228) mandates a '
                             'waiting period (‘iddah) for women—generally three menstrual '
                             'cycles—during which the husband may revoke the divorce if '
                             'it is the first or second pronouncement. This period also '
                             'serves to clarify lineage and allow for reconciliation.\n'
                             '\n'
                             'If disputes arise, the Qur’an (4:35) instructs families to '
                             'appoint arbiters from both sides to attempt reconciliation '
                             'before the divorce is finalized. In cases where the wife '
                             'seeks release, she may request khul‘, returning her mahr or '
                             'part of it, with the husband’s agreement (2:229). Custody '
                             'of children and maintenance are determined with the child’s '
                             'welfare as the priority, and the wife retains her right to '
                             'mahr and, in some cases, inheritance. Modern '
                             'Muslim-majority countries have codified these principles '
                             'differently: for example, Egypt and Pakistan require court '
                             'involvement to prevent abuse, while others, like Saudi '
                             'Arabia, rely more on traditional procedures. While divorce '
                             'is permitted, it is described as the most disliked of '
                             'lawful things by Allah (Abu Dawud 2177 [T]), underscoring '
                             'the emphasis on reconciliation and justice.',
                     ],
                     [
                         'Contemporary Issues and Misconceptions',
                         'Misunderstandings about talaq and family law persist in '
                             'many Muslim communities. One common misconception is that '
                             'pronouncing triple talaq in a single sitting instantly and '
                             'irrevocably ends a marriage. However, most Sunni '
                             'schools—including the Hanafi, Maliki, and Shafi‘i—regard '
                             'this practice as sinful, and some, such as the Ahl '
                             'al-Hadith and many modern jurists, consider it invalid or '
                             'at least not equivalent to three separate divorces. The '
                             'Qur’an (2:229-230) and the Prophet ﷺ emphasized a measured '
                             'process, with waiting periods (‘iddah) and opportunities '
                             'for reconciliation, not abrupt or impulsive separation. '
                             'Arbitration, as mandated in 4:35, is a key safeguard, '
                             'requiring both families to attempt resolution before '
                             'divorce is finalized.\n'
                             '\n'
                             'Modern Muslim-majority countries have responded to these '
                             'issues in diverse ways. For example, Egypt and Pakistan '
                             'have enacted laws that restrict or invalidate triple talaq '
                             'in one sitting, requiring documentation and court oversight '
                             'to prevent abuse. Khul‘, the process by which a wife seeks '
                             'release from marriage, is recognized in many legal systems, '
                             'though its procedures and requirements vary. Custody and '
                             'maintenance are also addressed, with mothers often given '
                             'priority for young children, and fathers remaining '
                             'responsible for financial support. Mahr (dower) remains the '
                             'wife’s right, and inheritance laws continue to be based on '
                             'Qur’anic principles (4:11-12). While divorce is permitted, '
                             'it is discouraged and described as hated by Allah (Abu '
                             'Dawud 2177 [T]), underscoring the importance of justice, '
                             'patience, and compassion in resolving family disputes.',
                     ],
                 ],
        'text': [
                    'وَٱلۡمُطَلَّقَٰتُ يَتَرَبَّصۡنَ بِأَنفُسِهِنَّ ثَلَٰثَةَ '
                        'قُرُوٓءٖۚ وَلَا يَحِلُّ لَهُنَّ أَن يَكۡتُمۡنَ مَا خَلَقَ '
                        'ٱللَّهُ فِيٓ أَرۡحَامِهِنَّ إِن كُنَّ يُؤۡمِنَّ بِٱللَّهِ '
                        'وَٱلۡيَوۡمِ ٱلۡأٓخِرِۚ وَبُعُولَتُهُنَّ أَحَقُّ بِرَدِّهِنَّ فِي '
                        'ذَٰلِكَ إِنۡ أَرَادُوٓاْ إِصۡلَٰحٗاۚ وَلَهُنَّ مِثۡلُ ٱلَّذِي '
                        'عَلَيۡهِنَّ بِٱلۡمَعۡرُوفِۚ وَلِلرِّجَالِ عَلَيۡهِنَّ دَرَجَةٞۗ '
                        'وَٱللَّهُ عَزِيزٌ حَكِيمٌ',
                    'Divorced women remain in waiting for three periods, and it is '
                        'not lawful for them to conceal what Allah has created in their '
                        'wombs if they believe in Allah and the Last Day. And their '
                        'husbands have more right to take them back in this [period] if '
                        'they want reconciliation. And due to the wives is similar to '
                        'what is expected of them, according to what is reasonable. But '
                        'the men have a degree over them [in responsibility and '
                        'authority]. And Allah is Exalted in Might and Wise',
                    '2:228',
                    'Notice the emphasis on fairness, the waiting period (‘iddah), '
                        'and the possibility of reconciliation, as well as the mutual '
                        'rights and responsibilities.',
                ],
        'hadith': [
                      'The most hated of permissible things to Allah is divorce.',
                      'Abu Dawud 2177',
                      'daif',
                  ],
        'turn': 'This lesson asks you to examine the procedures, debates, and '
                    'safeguards surrounding divorce in Islamic law. You are invited to '
                    'reflect on the Qur’anic verses and Prophetic guidance, understand '
                    'the reasoning behind waiting periods, arbitration, and the rights of '
                    'both spouses, and consider how these principles are applied or '
                    'adapted in modern legal systems. Engage with the sources, challenge '
                    'common misconceptions, and think critically about how justice and '
                    'compassion are balanced in family law.',
        'slip': "A common misconception is that saying 'talaq' three times in one "
                    'sitting always results in an immediate, irrevocable divorce. In '
                    'reality, most Sunni schools consider this practice sinful and '
                    'contrary to the Prophet’s ﷺ guidance, and some, like the Hanbali and '
                    'Zahiri, do not count it as three divorces. The Qur’an (2:229-230) '
                    'and many modern laws require a measured process with opportunities '
                    'for reconciliation, not abrupt separation.',
        'practice': 'This week, review your country’s laws on divorce and compare '
                        'them with the Qur’anic procedures for talaq and khul‘. Note '
                        'similarities and differences, especially regarding arbitration '
                        'and documentation.',
        'recap': [
                     'Talaq is a regulated process with waiting periods.',
                     'Triple talaq in one sitting is widely discouraged.',
                     'Arbitration is required before finalizing divorce.',
                     'Khul‘ allows a wife to seek release from marriage.',
                     'Modern laws aim to prevent abuse and protect rights.',
                 ],
        'check': [
                     [
                         'What is the purpose of the ‘iddah period after divorce?',
                         'It allows time for reconciliation, clarifies lineage, and '
                             'protects the rights of both spouses during the transition.',
                     ],
                     [
                         'How does Islamic law address triple talaq in one sitting?',
                         'Most Sunni schools consider it sinful and discourage it, '
                             'with some counting it as one divorce and others as three.',
                     ],
                     [
                         'What is khul‘ and when can it be used?',
                         'Khul‘ is a process where a wife seeks release from '
                             'marriage, usually by returning her mahr, with the husband’s '
                             'agreement.',
                     ],
                 ],
        'key_terms': [
                         [
                             'Talaq',
                             'Formal pronouncement of divorce by the husband in '
                                 'Islamic law.',
                         ],
                         [
                             'Iddah',
                             'Mandatory waiting period after divorce or widowhood '
                                 'before remarriage.',
                         ],
                         [
                             'Khul‘',
                             'Mutual release from marriage initiated by the wife, '
                                 'often involving return of mahr.',
                         ],
                         [
                             'Arbitration',
                             'Appointment of family representatives to attempt '
                                 'reconciliation before divorce is finalized.',
                         ],
                         [
                             'Mahr',
                             'Dower given by the husband to the wife at marriage, her '
                                 'legal right.',
                         ],
                     ],
        'sources': [
                       {
                           'citation': "Qur'an 2:228",
                           'kind': 'quran',
                           'grade': 'quran',
                           'url': '',
                           'note': 'Details waiting period and mutual rights',
                       },
                       {
                           'citation': 'Abu Dawud 2177',
                           'kind': 'hadith',
                           'grade': 'daif',
                           'url': '',
                           'note': 'Discourages divorce, used with caution',
                       },
                       {
                           'citation': 'Al-Muwatta’ of Malik',
                           'kind': 'book',
                           'grade': 'scholarly',
                           'url': '',
                           'note': 'Classical source on family law',
                       },
                   ],
        'quiz': [
                    {
                        'text': 'Which Qur’anic verse outlines the waiting period '
                                    '(‘iddah) for divorced women?',
                        'options': [
                                       '2:228',
                                       '4:35',
                                       '2:229',
                                       '65:1',
                                   ],
                        'correct_index': 0,
                        'explanation': '2:228 specifies the ‘iddah for divorced '
                                           'women; the others address arbitration, khul‘, '
                                           'or general divorce rules.',
                        'section': 'Foundations of Divorce in Islamic Law',
                        'difficulty': 'easy',
                    },
                    {
                        'text': 'What is the main purpose of arbitration in divorce '
                                    'according to the Qur’an?',
                        'options': [
                                       'To punish the spouses',
                                       'To attempt reconciliation',
                                       'To divide property',
                                       'To finalize the divorce',
                                   ],
                        'correct_index': 1,
                        'explanation': 'Arbitration aims to resolve disputes and '
                                           'encourage reconciliation before divorce is '
                                           'finalized, not to punish or divide property.',
                        'section': 'Qur’anic Guidance on Talaq and Khul‘',
                        'difficulty': 'easy',
                    },
                    {
                        'text': 'How do most Sunni schools view triple talaq in one '
                                    'sitting?',
                        'options': [
                                       'Valid and encouraged',
                                       'Sinful but effective',
                                       'Always invalid',
                                       'Required by law',
                                   ],
                        'correct_index': 1,
                        'explanation': 'Most Sunni schools consider it sinful but '
                                           'effective, though some modern laws and '
                                           'schools count it as invalid.',
                        'section': 'Procedures and Safeguards in Divorce',
                        'difficulty': 'medium',
                    },
                    {
                        'text': 'What is khul‘ in Islamic law?',
                        'options': [
                                       'A type of inheritance',
                                       'A form of arbitration',
                                       'A wife’s initiated divorce',
                                       'A child custody arrangement',
                                   ],
                        'correct_index': 2,
                        'explanation': 'Khul‘ is a process where a wife seeks release '
                                           'from marriage, usually by returning her mahr '
                                           'to the husband.',
                        'section': 'Qur’anic Guidance on Talaq and Khul‘',
                        'difficulty': 'medium',
                    },
                    {
                        'text': 'A husband pronounces talaq three times in one '
                                    'sitting. According to many modern laws, what is the '
                                    'result?',
                        'options': [
                                       'Immediate and final divorce',
                                       'No effect',
                                       'One revocable divorce',
                                       'Automatic khul‘',
                                   ],
                        'correct_index': 2,
                        'explanation': 'Many modern laws count it as one revocable '
                                           'divorce, not three; classical opinions vary, '
                                           'but abrupt separation is discouraged.',
                        'section': 'Contemporary Issues and Misconceptions',
                        'difficulty': 'hard',
                    },
                    {
                        'text': 'Which source is considered weak (daif) regarding the '
                                    'statement that divorce is the most hated permissible '
                                    'act?',
                        'options': [
                                       "Qur'an 2:228",
                                       'Abu Dawud 2177',
                                       'Al-Muwatta’ of Malik',
                                       'Sahih al-Bukhari',
                                   ],
                        'correct_index': 1,
                        'explanation': 'Abu Dawud 2177 is graded daif (weak); the '
                                           'others are either Qur’an, scholarly, or not '
                                           'the relevant hadith.',
                        'section': 'Foundations of Divorce in Islamic Law',
                        'difficulty': 'source-literacy',
                    },
                ],
    },

    'Inheritance': {
        'one_line': 'Islamic inheritance law ensures just, divinely mandated shares '
                        'for all heirs, reforming pre-Islamic customs and protecting '
                        'family rights.',
        'objectives': [
                          "Identify Qur'anic verses establishing fixed inheritance "
                              'shares and their significance',
                          'Distinguish between fixed-share heirs (dhawu al-furud) and '
                              "residuaries ('asabah)",
                          'Explain the order of distribution: debts, wasiyya, then '
                              'shares',
                          'Recognize contemporary challenges and misconceptions about '
                              "women's inheritance rights",
                      ],
        'hook': 'A family gathers after a patriarch’s passing, each member anxious '
                    'about their share. Who decides what is fair? The Qur’an’s detailed '
                    'inheritance laws, revealed in a society where women and children '
                    'were often left with nothing, now guarantee rights for every '
                    'heir—yet modern disputes and misunderstandings still threaten to '
                    'undermine these divine ordinances.',
        'beats': [
                     [
                         'Foundations of Islamic Inheritance',
                         "Inheritance (al-fara'id) in Islamic law is a divinely "
                             "mandated system, rooted in the Qur'an and Sunnah, that "
                             "determines how a Muslim's estate is distributed after "
                             "death. The Qur'an sets out fixed shares for close "
                             'relatives—husband, wife, parents, daughters, and '
                             'siblings—in verses such as 4:11-12 and 4:176. These shares '
                             'are not arbitrary but are considered rights (huquq) '
                             'established by Allah, reflecting a significant reform from '
                             'pre-Islamic Arabia, where women and children were often '
                             'excluded from inheritance. The Prophet ﷺ emphasized the '
                             'importance of fulfilling these rights, warning against '
                             'depriving rightful heirs, as reported in several hadith '
                             "collections. The Qur'an also allows for a bequest (wasiyya) "
                             'of up to one third of the estate (2:180), provided it does '
                             'not harm the fixed shares of the heirs, and only after '
                             'debts and funeral expenses are settled (4:8, 4:33).\n'
                             '\n'
                             'The system distinguishes between those who receive fixed '
                             'shares (dhawu al-furud) and those who inherit as '
                             "residuaries ('asabah), such as sons or paternal uncles, who "
                             'receive what remains after the fixed shares are '
                             'distributed. This framework is designed to balance justice '
                             'and compassion, ensuring that each relative receives their '
                             'due while preventing disputes. Differences exist between '
                             'Sunni schools regarding the application of certain shares '
                             'and the treatment of distant relatives, but the core '
                             'principles remain consistent. In the modern era, issues '
                             'such as agricultural land, business assets, and migration '
                             'have introduced new complexities, yet the foundational '
                             'rules continue to guide Muslim communities worldwide. The '
                             'sin of unjustly withholding inheritance is considered '
                             'grave, with the Prophet ﷺ warning of severe consequences '
                             'for those who violate these divine ordinances.',
                     ],
                     [
                         "Qur'anic Verses and Prophetic Guidance",
                         "The Qur'an established the fara'id—fixed shares of "
                             'inheritance—for close relatives, fundamentally reforming '
                             'pre-Islamic customs that often excluded women and the weak. '
                             'Verses such as 4:11-12 and 4:176 lay out precise '
                             'allocations: sons and daughters, parents, spouses, and '
                             'siblings each receive specified portions. For example, 4:11 '
                             'states, “Allah instructs you concerning your children: for '
                             'the male, what is equal to the share of two females,” and '
                             'continues to detail shares for parents and children. Verse '
                             '4:12 addresses the shares of spouses, while 4:176 clarifies '
                             'the inheritance of siblings in the absence of direct '
                             'descendants. These verses collectively ensure that '
                             'women—daughters, wives, mothers, and sisters—are entitled '
                             'to inheritance, a marked departure from pre-Islamic Arabia, '
                             'where they were often denied any share (see also 4:8, '
                             '4:33).\n'
                             '\n'
                             'The Prophet ﷺ reinforced these rulings, warning against '
                             'depriving rightful heirs. He said, “Give the shares to '
                             'those who are entitled to them, and whatever remains, give '
                             'to the closest male relative” (Sahih al-Bukhari). The '
                             'Qur’an also allows for a wasiyya (bequest) of up to one '
                             'third of the estate, provided it does not harm the fixed '
                             'shares (2:180). Debts and funeral expenses must be settled '
                             'before distribution. The sin of depriving heirs is '
                             'emphasized in both Qur’an and hadith, with severe warnings '
                             'for those who alter Allah’s prescribed shares. These '
                             'foundational texts form the basis for the detailed rules '
                             'and the moral imperative to uphold justice in inheritance.',
                     ],
                     [
                         'Categories and Steps of Inheritance',
                         'Islamic inheritance law divides heirs into distinct '
                             'categories, each with specific rights and shares. The '
                             'Qur’an (4:11-12, 4:176) establishes fixed shares (fara’id) '
                             'for close relatives: husband, wife, parents, daughters, and '
                             'siblings. For example, a wife receives one quarter if there '
                             'are no children, and one eighth if there are children '
                             '(4:12). Daughters receive half the estate if alone, or '
                             'two-thirds collectively if more than one (4:11). If only '
                             'parents survive, the mother receives one third, but if '
                             'there are children, her share is reduced to one sixth. The '
                             'remaining estate, after fixed shares are distributed, goes '
                             'to the ‘asabah—male agnatic relatives such as sons or '
                             'brothers—who inherit what is left according to their '
                             'proximity.\n'
                             '\n'
                             'The process follows a strict order: first, debts and '
                             'funeral expenses are paid, then any valid bequest (wasiyya) '
                             'up to one third of the estate is executed, as stated in '
                             '2:180. Only after these are the shares distributed among '
                             'the heirs. The Prophet ﷺ emphasized the importance of not '
                             'depriving rightful heirs, warning that doing so is a grave '
                             'sin (Sahih Bukhari 6737). Differences exist between Sunni '
                             'schools regarding distant relatives and the treatment of '
                             'siblings, but all agree on the primacy of Qur’anic shares. '
                             'Modern complications, such as agricultural land reforms or '
                             'migration, can challenge the application of these rules, '
                             'but the foundational steps remain unchanged. The Qur’an’s '
                             'reforms notably improved the rights of women, granting them '
                             'inheritance where pre-Islamic Arabia often excluded them '
                             '(4:8, 4:33).',
                     ],
                     [
                         'Contemporary Challenges and Misconceptions',
                         "Despite the clarity of the fara'id system, modern realities "
                             'often complicate its application. Migration, for example, '
                             'can place Muslim families under legal systems that do not '
                             'recognize Islamic inheritance, leading to disputes or the '
                             'exclusion of rightful heirs. Agricultural land reforms in '
                             'countries like Egypt and India, or the division of family '
                             "businesses, may conflict with the Qur'anic shares (4:11-12, "
                             '4:176), requiring careful navigation to uphold both '
                             'religious and civil obligations. Additionally, the Prophet '
                             'ﷺ warned against depriving heirs of their rights, '
                             'describing it as a grave sin (see 4:33), yet some families '
                             'still attempt to bypass daughters or wives, echoing '
                             "pre-Islamic injustices that the Qur'an explicitly reformed.\n"
                             '\n'
                             'A common misconception is that women receive less out of '
                             "inferiority, but the Qur'an’s reforms (4:8, 4:11) actually "
                             'elevated women’s status by granting them fixed shares, a '
                             'radical departure from pre-Islamic Arabia where women were '
                             'often excluded entirely. The wasiyya (bequest) up to one '
                             'third (2:180) allows for additional flexibility, but cannot '
                             'override the fixed shares of Qur’anic heirs. Debts and '
                             'funeral expenses must be settled before any distribution, a '
                             'step sometimes neglected in practice. Differences between '
                             "Sunni schools—such as the Hanafi and Shafi'i approaches to "
                             'siblings or grandparents—can also affect outcomes, making '
                             'scholarly consultation essential. Ultimately, the integrity '
                             'of inheritance reflects both faithfulness to divine law and '
                             'justice among kin, and neglecting these duties can have '
                             'lasting spiritual and social consequences.',
                     ],
                 ],
        'text': [
                    'يُوصِيكُمُ ٱللَّهُ فِيٓ أَوۡلَٰدِكُمۡۖ لِلذَّكَرِ مِثۡلُ حَظِّ '
                        'ٱلۡأُنثَيَيۡنِۚ فَإِن كُنَّ نِسَآءٗ فَوۡقَ ٱثۡنَتَيۡنِ '
                        'فَلَهُنَّ ثُلُثَا مَا تَرَكَۖ وَإِن كَانَتۡ وَٰحِدَةٗ فَلَهَا '
                        'ٱلنِّصۡفُۚ وَلِأَبَوَيۡهِ لِكُلِّ وَٰحِدٖ مِّنۡهُمَا ٱلسُّدُسُ '
                        'مِمَّا تَرَكَ إِن كَانَ لَهُۥ وَلَدٞۚ فَإِن لَّمۡ يَكُن لَّهُۥ '
                        'وَلَدٞ وَوَرِثَهُۥٓ أَبَوَاهُ فَلِأُمِّهِ ٱلثُّلُثُۚ فَإِن كَانَ '
                        'لَهُۥٓ إِخۡوَةٞ فَلِأُمِّهِ ٱلسُّدُسُۚ مِنۢ بَعۡدِ وَصِيَّةٖ '
                        'يُوصِي بِهَآ أَوۡ دَيۡنٍۗ ءَابَآؤُكُمۡ وَأَبۡنَآؤُكُمۡ لَا '
                        'تَدۡرُونَ أَيُّهُمۡ أَقۡرَبُ لَكُمۡ نَفۡعٗاۚ فَرِيضَةٗ مِّنَ '
                        'ٱللَّهِۗ إِنَّ ٱللَّهَ كَانَ عَلِيمًا حَكِيمٗا',
                    'Allah instructs you concerning your children: for the male, what '
                        'is equal to the share of two females. But if there are [only] '
                        "daughters, two or more, for them is two thirds of one's estate. "
                        "And if there is only one, for her is half. And for one's "
                        'parents, to each one of them is a sixth of his estate if he left '
                        'children. But if he had no children and the parents [alone] '
                        'inherit from him, then for his mother is one third. And if he '
                        'had brothers [or sisters], for his mother is a sixth, after any '
                        'bequest he [may have] made or debt. Your parents or your '
                        'children - you know not which of them are nearest to you in '
                        'benefit. [These shares are] an obligation [imposed] by Allah. '
                        'Indeed, Allah is ever Knowing and Wise',
                    '4:11',
                    'Notice how the verse specifies shares for sons and daughters, '
                        'correcting pre-Islamic exclusion and establishing clear, just '
                        'allocations.',
                ],
        'hadith': [
                      'Give the shares to those who are entitled to them, and '
                          'whatever remains, give to the closest male relative.',
                      'Sahih al-Bukhari 6732',
                      'H — sahih',
                  ],
        'turn': 'You are asked to understand not just the technical rules of '
                    'inheritance, but the ethical and spiritual weight behind them. '
                    'Reflect on how the Qur’an’s reforms protected the vulnerable, '
                    'especially women, and why debts and bequests must be settled before '
                    'dividing the estate. Consider the consequences—both legal and '
                    'moral—of neglecting these duties, and how modern situations like '
                    'migration or business assets can complicate the process. Your task '
                    'is to grasp both the letter and the spirit of these laws, ensuring '
                    'justice and faithfulness in real-life scenarios.',
        'slip': 'A common error is believing women receive less out of inferiority. '
                    'In reality, the Qur’an’s reforms granted women fixed shares where '
                    'they previously had none (4:11, 4:8). Shares differ due to financial '
                    'responsibilities, not value. The Prophet ﷺ warned against depriving '
                    'any heir, and scholars agree that denying women their rights is a '
                    'grave sin.',
        'practice': 'Review your family’s understanding of inheritance. Discuss with '
                        'elders how shares are determined and clarify any misconceptions, '
                        'especially about women’s rights and the order of distribution.',
        'recap': [
                     'Qur’an sets fixed shares for heirs.',
                     'Women gained inheritance rights through divine law.',
                     'Debts and wasiyya come before shares.',
                     '‘Asabah inherit what remains after fixed shares.',
                     'Modern issues require careful, just application.',
                 ],
        'check': [
                     [
                         'What must be settled before distributing inheritance shares?',
                         'Debts and funeral expenses must be paid first, then any '
                             'valid wasiyya, before dividing the estate among heirs.',
                     ],
                     [
                         'How did the Qur’an change women’s inheritance rights?',
                         'It granted women fixed shares, ending their exclusion and '
                             'ensuring daughters, wives, mothers, and sisters receive '
                             'inheritance.',
                     ],
                     [
                         'What is the difference between dhaw al-furud and ‘asabah?',
                         'Dhawu al-furud receive fixed shares set by the Qur’an, '
                             'while ‘asabah inherit any remainder after those shares are '
                             'distributed.',
                     ],
                 ],
        'key_terms': [
                         [
                             "Fara'id",
                             'The fixed shares of inheritance established by the '
                                 'Qur’an for specific heirs.',
                         ],
                         [
                             'Wasiyya',
                             'A bequest of up to one third of the estate, executed '
                                 'after debts and before shares.',
                         ],
                         [
                             'Dhawu al-furud',
                             'Heirs who receive specific, fixed shares as detailed in '
                                 'the Qur’an.',
                         ],
                         [
                             '‘Asabah',
                             'Residuary heirs who inherit what remains after fixed '
                                 'shares are distributed.',
                         ],
                         [
                             'Huquq',
                             'Rights established by Allah, including the entitlement '
                                 'to inheritance shares.',
                         ],
                     ],
        'sources': [
                       {
                           'citation': "Qur'an 4:11",
                           'kind': 'quran',
                           'grade': 'quran',
                           'url': '',
                           'note': 'Establishes fixed shares for children, parents, '
                                       'and spouses',
                       },
                       {
                           'citation': 'Sahih al-Bukhari 6732',
                           'kind': 'hadith',
                           'grade': 'sahih',
                           'url': '',
                           'note': 'Prophet’s instruction on distributing shares and '
                                       'residue',
                       },
                       {
                           'citation': 'Al-Mughni by Ibn Qudamah',
                           'kind': 'book',
                           'grade': 'scholarly',
                           'url': '',
                           'note': 'Classical fiqh reference on inheritance rules',
                       },
                   ],
        'quiz': [
                    {
                        'text': 'Which Qur’anic verse first details the shares for '
                                    'sons and daughters in inheritance?',
                        'options': [
                                       '4:11',
                                       '2:180',
                                       '4:176',
                                       '4:33',
                                   ],
                        'correct_index': 0,
                        'explanation': '4:11 specifies shares for children; the '
                                           'others address bequests, siblings, or general '
                                           'rights.',
                        'section': "Qur'anic Verses and Prophetic Guidance",
                        'difficulty': 'easy',
                    },
                    {
                        'text': 'What is the maximum portion of an estate that can be '
                                    'given as wasiyya (bequest)?',
                        'options': [
                                       'One third',
                                       'One half',
                                       'One quarter',
                                       'All of it',
                                   ],
                        'correct_index': 0,
                        'explanation': 'Wasiyya is limited to one third, ensuring '
                                           'fixed shares are not harmed.',
                        'section': 'Categories and Steps of Inheritance',
                        'difficulty': 'easy',
                    },
                    {
                        'text': 'Why did the Qur’an grant women fixed shares in '
                                    'inheritance?',
                        'options': [
                                       'To correct pre-Islamic exclusion and ensure '
                                           'justice',
                                       'Because women always managed property',
                                       'To favor daughters over sons',
                                       'To reduce family disputes only',
                                   ],
                        'correct_index': 0,
                        'explanation': 'The reform ended exclusion and established '
                                           'justice, not to favor or diminish any gender.',
                        'section': 'Foundations of Islamic Inheritance',
                        'difficulty': 'medium',
                    },
                    {
                        'text': 'What is the first step before distributing '
                                    'inheritance according to Islamic law?',
                        'options': [
                                       'Paying debts and funeral expenses',
                                       'Dividing among sons',
                                       'Calculating business assets',
                                       'Giving to the eldest child',
                                   ],
                        'correct_index': 0,
                        'explanation': 'Debts and funeral costs are settled before '
                                           'any shares are distributed.',
                        'section': 'Categories and Steps of Inheritance',
                        'difficulty': 'medium',
                    },
                    {
                        'text': 'A Muslim dies leaving only a wife and a brother. '
                                    'After debts and wasiyya, how is the estate divided?',
                        'options': [
                                       'Wife gets one half, brother gets the rest',
                                       'Wife gets one quarter, brother gets the rest',
                                       'Wife gets all, brother gets nothing',
                                       'Brother gets all, wife gets nothing',
                                   ],
                        'correct_index': 1,
                        'explanation': 'Wife receives one quarter (no children), '
                                           'brother as ‘asabah gets the remainder.',
                        'section': 'Categories and Steps of Inheritance',
                        'difficulty': 'application',
                    },
                    {
                        'text': 'Which classical source is widely referenced for '
                                    'detailed inheritance rules in Sunni law?',
                        'options': [
                                       'Al-Mughni by Ibn Qudamah',
                                       'Riyadh as-Salihin',
                                       'Al-Muwatta’ of Malik',
                                       'Tafsir al-Jalalayn',
                                   ],
                        'correct_index': 0,
                        'explanation': 'Al-Mughni is a major fiqh reference; the '
                                           'others are not focused on inheritance law.',
                        'section': 'Contemporary Challenges and Misconceptions',
                        'difficulty': 'source-literacy',
                    },
                ],
    },

    'Dress and modesty': {
        'one_line': 'True modesty in Islam blends outward covering with an inward '
                        'heart that rejects pride and seeks humility.',
        'objectives': [
                          'Identify the parts of the body defined as awrah for men '
                              'and women.',
                          "Explain the Qur'anic verses and Prophetic sayings that "
                              'shape dress guidelines.',
                          'Distinguish cultural customs from religious obligations '
                              'regarding hijab and attire.',
                          'Apply modesty principles to a contemporary personal or '
                              'professional dressing dilemma.',
                      ],
        'hook': 'Imagine stepping into a bustling office where the dress code demands '
                    'tight, form‑fitting uniforms for safety. You feel a tug between the '
                    "employer’s requirement and the Qur'anic call to conceal the awrah. "
                    'How would you reconcile the two without compromising either your job '
                    'or your faith?',
        'beats': [
                     [
                         'Defining Modesty and Dress',
                         "Modesty (haya') in Islam is a moral quality that governs "
                             'behavior, speech, and appearance for both women and men. It '
                             "is rooted in the Qur'an and the Sunnah, directing believers "
                             'to guard their bodies and hearts from shameful exposure. '
                             'The concept of awrah specifies the parts of the body that '
                             'must be concealed in public, varying slightly between '
                             'genders. By covering the awrah, Muslims express humility, '
                             'protect societal harmony, and avoid provoking desire in '
                             'others within their community.\n'
                             '\n'
                             'Islamic guidelines prescribe loose, non‑transparent '
                             'garments that do not cling to the shape of the body. For '
                             'women, the jilbab or khimar should drape over the head and '
                             'chest, while the lower garment (izar) covers the legs to '
                             'the ankles. Men are instructed to wear a lower garment that '
                             'reaches at least the mid‑shin and to avoid exposing the '
                             'area between the navel and the knees. Both sexes must '
                             'eschew clothing that signifies pride, extravagance, or '
                             'imitation of Islamic fashions.\n'
                             '\n'
                             'The heart and gaze are central to the Islamic ethic of '
                             'dress; outward covering is ineffective without inner '
                             "sincerity. The Qur'an warns against drawing unnecessary "
                             'attention, and the Prophet ﷺ emphasized that modesty begins '
                             'with intention (niyyah). Cultural practices, such as '
                             'specific colors or regional styles, may influence how '
                             'garments are worn, but they are not religious obligations. '
                             'Coercive enforcement contradicts the principle that faith '
                             'cannot be compelled, reinforcing that modesty remains a '
                             'personal, spiritual commitment for every.',
                     ],
                     [
                         "Qur'anic and Prophetic Evidence",
                         "The Qur'an explicitly addresses dress in several verses. In "
                             'Surah An‑Nur 24:30‑31, believing men and women are '
                             'commanded to lower their gazes and guard their modesty, '
                             'with women instructed to draw their khimar over their '
                             'bosoms. Surah Al‑Aʿrāf 7:26 reminds believers that Allah '
                             'created adornments for both genders but warns against '
                             'excess, stating that beauty is a test. These verses '
                             'establish a divine framework that links inner piety with '
                             'external appearance in daily life.\n'
                             '\n'
                             'The Prophet ﷺ provided practical guidance on clothing. A '
                             'narrated hadith reports that he said, “Modesty is part of '
                             'faith; when a man wears a garment that is tight, it '
                             'nullifies his prayer” (Sahih Muslim 2:187). Another report '
                             'states, “The best of clothing is that which covers the '
                             'awrah and is not excessive” (T). These traditions clarify '
                             'that tight or revealing attire defeats the purpose of '
                             "worship, while simple, loose garments fulfill the Qur'anic "
                             'injunctions for the community.\n'
                             '\n'
                             'Scholars differ on whether the head covering for women is a '
                             'legal (fard) requirement or a recommended (mustahabb) '
                             "practice. The majority view, based on the Qur'anic command "
                             'to draw the khimar over the bosom and the Prophet’s ﷺ '
                             'example, treats it as obligatory for modesty. Minority '
                             'opinions cite context and argue for flexibility, '
                             "emphasizing that coercion contradicts the Qur'anic "
                             'principle that there is no compulsion in religion (2:256). '
                             'Ultimately, heart’s intention and gaze’s restraint define '
                             'true modesty.',
                     ],
                     [
                         'Categories and Conditions of Modesty',
                         "Modesty (haya') in Islam is divided into outward dress and "
                             'inward intention. The outward component requires covering '
                             'the awrah: for women this includes the whole body except '
                             'the face and hands, and for men the area from the navel to '
                             'the knees (2:187). Clothing must be loose enough that it '
                             'does not outline the shape, as the Prophet ﷺ warned against '
                             'garments that cling or reveal. The Qur’an commands '
                             'believers to “draw their cloaks close” (33:59) and to '
                             '“lower their gaze” (24:30‑31), linking modesty to both '
                             'attire and behavior.\n'
                             '\n'
                             'The specific garments prescribed illustrate these '
                             'principles. Women are instructed to wear a jilbab or khimar '
                             'that extends over the chest and reaches the wrists, '
                             'ensuring that no skin is exposed beneath the veil (33:35). '
                             'Men are to wear a lower garment that covers the awrah and '
                             'to avoid overly ornate or prideful dress, reflecting the '
                             'Prophet’s saying that “pride is a disease of the heart” '
                             '[T]. Both sexes must avoid clothing that attracts undue '
                             'attention, such as bright colors or flashy accessories, '
                             'because modesty seeks humility rather than exhibition.\n'
                             '\n'
                             'Legal scholars differ on whether the head covering for '
                             'women is obligatory or recommended. The majority view '
                             'treats the hijab as a binding command, citing the Qur’an’s '
                             'call for women to “draw their veils over themselves” '
                             '(33:59). A minority sees it as cultural practice, '
                             'emphasizing the core requirement of covering the awrah and '
                             'maintaining modest demeanor. Regardless of the ruling, '
                             'coercion is rejected; Islam obliges the heart’s intention '
                             'and the gaze’s restraint, not forced uniformity.',
                     ],
                     [
                         'Modern Misconceptions and Practical Application',
                         'A common misconception equates modest dress with cultural '
                             'uniformity, ignoring the distinction between religious '
                             'obligation and regional custom. In Southeast Asia, women '
                             'may wear a loose blouse and a sarong, fulfilling the awrah '
                             'requirement without a full headscarf, while in the Gulf the '
                             'jilbab is standard. Both satisfy the Qur’anic mandate '
                             'because the essential criteria are coverage, looseness, and '
                             'avoidance of ostentation. The heart’s modesty, however, '
                             'remains the decisive factor; a tightly sewn garment that '
                             "still reveals shape does not fulfill the spirit of haya'.\n"
                             '\n'
                             'Contemporary workplaces often present dilemmas about '
                             'attire. Employers may require uniforms that are '
                             'form‑fitting for safety, yet Islamic guidelines permit '
                             'temporary exceptions when the clothing does not '
                             'intentionally expose the awrah. Scholars advise negotiating '
                             'modest alternatives—such as layering a loose shirt over a '
                             'uniform or using a scarf that does not become a fashion '
                             'statement. The principle of “no harm” (la darar) allows '
                             'flexibility, provided the core modesty standards are '
                             'respected and the individual’s intention remains sincere.\n'
                             '\n'
                             'When modesty is misunderstood as oppression, the result can '
                             'be social backlash and alienation of Muslims who strive to '
                             'obey their faith. Conversely, embracing modest dress as an '
                             'expression of humility can foster personal dignity and '
                             'communal respect. The practice also serves as a visible '
                             'reminder to guard the gaze and nurture inner purity. By '
                             'aligning outer appearance with inner intention, believers '
                             'embody the Qur’an’s call to “lower their gaze” (24:30‑31) '
                             'and to present themselves as servants of Allah, not as '
                             'objects of worldly admiration.',
                     ],
                 ],
        'text': [
                    'قُل لِّلۡمُؤۡمِنِينَ يَغُضُّواْ مِنۡ أَبۡصَٰرِهِمۡ وَيَحۡفَظُواْ '
                        'فُرُوجَهُمۡۚ ذَٰلِكَ أَزۡكَىٰ لَهُمۡۚ إِنَّ ٱللَّهَ خَبِيرُۢ '
                        'بِمَا يَصۡنَعُونَ',
                    'Tell the believing men to reduce [some] of their vision and '
                        'guard their private parts. That is purer for them. Indeed, Allah '
                        'is Acquainted with what they do',
                    '24:30',
                    'Notice how the verse links visual restraint directly to the '
                        'covering of the chest.',
                ],
        'hadith': [
                      'The Prophet ﷺ said, “Modesty is part of faith; a man who wears '
                          'tight clothing nullifies his prayer.”',
                      'Sahih Muslim, Book 2, Hadith 187',
                      'H — sahih',
                  ],
        'turn': 'This lesson asks you to examine both your wardrobe and your '
                    'intentions. First, list the garments you wear daily and mark which '
                    'pieces truly conceal the awrah without clinging to the body. Next, '
                    'reflect on why you choose each item—are you seeking comfort, fashion '
                    'approval, or genuine humility? Then, test your gaze by noting '
                    'moments when you feel drawn to look at others or be looked at. '
                    'Finally, design a modest alternative for any piece that fails either '
                    'test, whether by adding a loose layer, choosing a darker hue, or '
                    'adjusting length. The goal is a cohesive practice where outer dress '
                    'and inner purpose reinforce each other.',
        'slip': 'A frequent misconception is that the hijab must be a specific '
                    'style—often imagined as a tight, fashion‑forward headscarf. Scholars '
                    'agree that the essential requirement is covering the hair and neck, '
                    'not the cut or fabric. Evidence from Surah 33:59 and the Prophet’s ﷺ '
                    'practice shows any modest covering that does not reveal shape '
                    'fulfills the command. Rigid cultural norms should not be mistaken '
                    'for religious law; flexibility is permitted as long as the awrah '
                    'remains concealed and the attire stays non‑ostentatious.',
        'practice': 'This week, choose one piece of clothing you wear '
                        'regularly—perhaps a shirt or uniform—and add a loose, '
                        'non‑transparent layer underneath. Observe how the added modesty '
                        'feels physically and spiritually, and note any reactions from '
                        'yourself or others.',
        'recap': [
                     'Awrah differs: women cover all except face and hands; men cover '
                         'navel to knees.',
                     "Qur'an and Sunnah demand loose, non‑transparent garments.",
                     'Hijab is a covering, not a fixed fashion; culture adds style.',
                     'Coercion contradicts Islam; modesty must be a personal '
                         'conviction.',
                     'Heart, gaze, and intention complete the outward dress.',
                 ],
        'check': [
                     [
                         'What body parts constitute the awrah for a Muslim man?',
                         'From the navel to the knees, including the area between them.',
                     ],
                     [
                         "Which Qur'anic verse commands women to draw their khimar "
                             'over their bosoms?',
                         'Surah An‑Nur 24:30‑31.',
                     ],
                     [
                         'Name one reason scholars reject forced dress codes in Islam.',
                         "Because the Qur'an states there is no compulsion in "
                             'religion (2:256).',
                     ],
                 ],
        'key_terms': [
                         [
                             'Awrah',
                             'The parts of the body that must be concealed in public '
                                 'according to Islamic law.',
                         ],
                         [
                             'Hijab',
                             "A modest covering for a woman's hair and neck, not a "
                                 'specific style.',
                         ],
                         [
                             'Jilbab',
                             'A loose outer garment that covers the whole body except '
                                 'the face and hands.',
                         ],
                         [
                             "Haya'",
                             'A moral sense of modesty that governs behavior, speech, '
                                 'and appearance.',
                         ],
                         [
                             'La darar',
                             'The principle of ‘no harm’, allowing flexibility in '
                                 'dress when necessary.',
                         ],
                     ],
        'sources': [
                       {
                           'citation': "Qur'an 24:30‑31",
                           'kind': 'quran',
                           'grade': 'quran',
                           'url': '',
                           'note': 'Establishes gaze lowering and khimar covering.',
                       },
                       {
                           'citation': 'Sahih Muslim, Book 2, Hadith 187',
                           'kind': 'hadith',
                           'grade': 'sahih',
                           'url': '',
                           'note': 'Links tight clothing to nullifying prayer.',
                       },
                       {
                           'citation': 'Al‑Muwatta, Imam Malik, Book of Dress',
                           'kind': 'book',
                           'grade': 'scholarly',
                           'url': '',
                           'note': 'Discusses loose, non‑clinging attire.',
                       },
                   ],
        'quiz': [
                    {
                        'text': "Which part of a woman's body is NOT required to be "
                                    'covered according to the majority view?',
                        'options': [
                                       'Face',
                                       'Hands',
                                       'Feet',
                                       'Hair',
                                   ],
                        'correct_index': 1,
                        'explanation': 'Hands are exempt; the face may be uncovered, '
                                           'but many choose to cover it. Feet are covered '
                                           'by the lower garment.',
                        'section': 'Defining Modesty and Dress',
                        'difficulty': 'easy',
                    },
                    {
                        'text': 'What does Surah Al‑Aʿrāf 7:26 primarily warn '
                                    'believers about?',
                        'options': [
                                       'Excessive adornment',
                                       'Neglecting prayer',
                                       'Eating prohibited food',
                                       'Missing the fast',
                                   ],
                        'correct_index': 0,
                        'explanation': 'It reminds believers that beauty is a test '
                                           'and warns against extravagance. The other '
                                           'options are unrelated to this verse.',
                        'section': 'Defining Modesty and Dress',
                        'difficulty': 'easy',
                    },
                    {
                        'text': 'According to the hadith cited, what is the effect of '
                                    "wearing tight clothing on a man's prayer?",
                        'options': [
                                       'It nullifies it',
                                       'It increases its reward',
                                       'It has no effect',
                                       'It is recommended',
                                   ],
                        'correct_index': 0,
                        'explanation': 'The Prophet ﷺ said tight garments nullify '
                                           'prayer, emphasizing the link between modest '
                                           'dress and worship. Other options contradict '
                                           'the hadith.',
                        'section': "Qur'anic and Prophetic Evidence",
                        'difficulty': 'medium',
                    },
                    {
                        'text': 'Which scholarly principle permits temporary '
                                    'deviation from strict modest dress for safety '
                                    'reasons?',
                        'options': [
                                       'La darar',
                                       'Istihsan',
                                       'Ijma',
                                       'Qiyas',
                                   ],
                        'correct_index': 0,
                        'explanation': 'La darar (no harm) allows flexibility when '
                                           'strict dress would cause injury. The other '
                                           'principles address different jurisprudential '
                                           'issues.',
                        'section': "Qur'anic and Prophetic Evidence",
                        'difficulty': 'medium',
                    },
                    {
                        'text': 'If a woman wears a loose blouse and a sarong that '
                                    'cover her awrah, what does this demonstrate?',
                        'options': [
                                       'Cultural adaptation of modesty',
                                       'Failure to follow hijab law',
                                       'Excessive modesty',
                                       'Unnecessary innovation',
                                   ],
                        'correct_index': 0,
                        'explanation': 'It shows cultural adaptation while meeting '
                                           'the core requirements of coverage and '
                                           'looseness. It does not violate hijab law.',
                        'section': 'Categories and Conditions of Modesty',
                        'difficulty': 'hard',
                    },
                    {
                        'text': 'Which source would best help a student verify '
                                    'whether a specific headscarf style is religiously '
                                    'required?',
                        'options': [
                                       'Classical fiqh book',
                                       'Travel blog',
                                       'Fashion magazine',
                                       'Social media poll',
                                   ],
                        'correct_index': 0,
                        'explanation': 'A classical fiqh work provides scholarly '
                                           'rulings; the other sources lack authoritative '
                                           'evidence.',
                        'section': 'Modern Misconceptions and Practical Application',
                        'difficulty': 'hard',
                    },
                ],
    },

}

# END
