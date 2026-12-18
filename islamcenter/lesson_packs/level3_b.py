"""Level 3 lesson packs, part B (lessons 13-24).

Worship and practice: purification, prayer, fasting, zakat and hajj.
Each pack is written for its own lesson; the opening, the beats, the
misconception, the practice, the self-check and the quiz are all specific
to the topic.
"""

PACKS = {

    'Funeral prayer': {
        'one_line': 'The funeral prayer is a communal duty: four takbirs, no bowing, '
                        'one plea for mercy.',
        'objectives': [
                          'Define fard kifayah and distinguish it from fard ayn in '
                              'the context of Salat al-janazah.',
                          'Describe the four-takbir structure of the funeral prayer '
                              'and explain why it has no ruku or sujud.',
                          'Identify the key supplications for the deceased and the '
                              "Prophet's teaching on mourning and condolence.",
                          'Evaluate common misconceptions about death and grief using '
                              "Qur'anic and hadith evidence.",
                      ],
        'hook': 'A body lies before the congregation; the imam raises four takbirs, '
                    'and the community answers for a life already ended. No adhan sounds '
                    'and no one bows. Why does Islam ask the living to stand for one who '
                    'cannot act?',
        'beats': [
                     [
                         'Fard Kifayah: A Duty the Community Owes Its Dead',
                         'Salat al-janazah, the funeral prayer, is the prayer offered '
                             'over a deceased Muslim before burial. Sunni jurisprudence '
                             'classifies it as **fard kifayah**, a communal obligation: '
                             'if a sufficient number of the community performs it, the '
                             'obligation lifts from the rest, but if nobody does, the '
                             'whole community carries the sin. This distinguishes it from '
                             'fard ayn, an individual duty like the five daily prayers, '
                             "which no one can discharge on another's behalf. The "
                             "Malikis, Shafi'is and Hanbalis treat it so, and the Hanafis "
                             'agree while stressing that the ruler should organise it '
                             'publicly.\n'
                             '\n'
                             'Its form is unlike any other prayer. There is no adhan and '
                             'no iqamah, no ruku and no sujud, and no fixed time window '
                             'tied to the sun. The congregation stands, usually in rows '
                             'facing the qiblah with the body placed before them, and the '
                             'imam pronounces four takbirs, saying Allahu akbar at each. '
                             'Between the takbirs the worshippers praise Allah, send '
                             'blessings on the Prophet ﷺ, and supplicate for the '
                             'deceased. Because there is no bowing or prostration, the '
                             'prayer may be offered at times when ordinary prayer is '
                             'disliked, and it is performed standing even by those who '
                             'would normally pray sitting.\n'
                             '\n'
                             'The duty attaches to the Muslims of the locality where the '
                             'person dies; the imam or the authorities arrange it, and a '
                             'single valid performance by the community suffices.',
                     ],
                     [
                         "Every Soul Will Taste Death: The Qur'anic Frame",
                         'The verse that anchors the rite is Qur\'an 3:185: "Every '
                             'soul will taste death, and you will only be given your full '
                             'reward on the Day of Resurrection. So whoever is drawn away '
                             'from the Fire and admitted to Paradise has truly '
                             'succeeded." Death appears here as a universal fact, and the '
                             'verse redirects attention to the Resurrection, where '
                             'accounts are settled. That is the logic of the funeral '
                             'prayer: the living stand over a body that has already '
                             'crossed, and ask on its behalf for the outcome the verse '
                             'describes.\n'
                             '\n'
                             'The practice of the Prophet ﷺ is recorded in Sahih '
                             'al-Bukhari 1245, where he says that whoever follows the '
                             'bier of a Muslim out of faith and hope of reward, and stays '
                             'until the prayer is offered and the burial finished, '
                             'returns with two qirats, each qirat like the mountain of '
                             'Uhud. The reward is attached to accompanying the '
                             'procession, praying, and waiting for the grave to be '
                             'filled, which is why jurists discourage leaving right after '
                             'the takbirs.\n'
                             '\n'
                             'Sahih Muslim 954 records the Prophet ﷺ standing in prayer '
                             'over a dead man with the companions behind him, and the '
                             "chapter it opens supplies the supplication's wording. The "
                             'rite is inherited practice, not a later invention: the '
                             'community does for its dead what it watched the Prophet ﷺ '
                             'do in Madinah. It is the one act of worship performed for '
                             'another person rather than for oneself.',
                     ],
                     [
                         'Four Takbirs, No Bowing: The Shape of the Rite',
                         'The prayer opens with the intention and the first takbir, '
                             'and the worshippers stand throughout: no ruku, no sujud, no '
                             'sitting except a pause before the salutation. The imam says '
                             '"Allahu akbar" four times; the schools agree on four, '
                             'though reports of five exist and some jurists acted on '
                             'them. Between the takbirs the content is fixed: after the '
                             'first, the Fatiha; after the second, the salawat on the '
                             'Prophet ﷺ; after the third, supplication for the dead; '
                             'after the fourth, a pause and the taslim.\n'
                             '\n'
                             "The du'a is the heart of the prayer, and the wording most "
                             'often used is the one the Prophet ﷺ taught: "Allahumma '
                             "ighfir lahu wa irhamhu wa 'afihi wa'fu 'anhu, wa akrim "
                             'nuzulahu wa wassi\' mudkhalahu" (Sahih Muslim 963). Pronouns '
                             'follow the dead: lahu for a man, laha for a woman; for a '
                             'child, "Allahumma ij\'alhu dhukhran li-walidayhi wa shafi\'an '
                             'mujaban." The Malikis do not recite the Fatiha here, '
                             'holding the prayer to be praise and supplication only; the '
                             "Shafi'is recite it after the first takbir, and the Hanafi "
                             'fatwa follows them.\n'
                             '\n'
                             'Position matters: reports in the Sunan collections describe '
                             'the Prophet ﷺ standing at the head of a man and at the '
                             'middle of a woman [T]. The prayer may be offered over a '
                             "present body or an absent one, as in the Prophet's ﷺ prayer "
                             'for the Negus of Abyssinia, performed in Madinah while the '
                             'body lay in Africa.',
                     ],
                     [
                         'Three Days of Mourning, a Lifetime of Reminder',
                         'Islamic law permits grief but disciplines its expression. '
                             'The Prophet ﷺ said it is not lawful for a woman who '
                             'believes in Allah and the Last Day to mourn more than three '
                             'days, except for her husband, for whom the waiting period '
                             "is four months and ten days (Sahih al-Bukhari 1281; Qur'an "
                             '2:234). Mourning here means abstaining from adornment, not '
                             'the absence of sorrow: the Prophet ﷺ wept at the death of '
                             'his son Ibrahim and said, "The eye sheds tears and the '
                             'heart grieves, but we do not say except what pleases '
                             'Allah."\n'
                             '\n'
                             'Condolence is recommended, with the words the Prophet ﷺ '
                             'taught: "Inna lillahi ma akhadha wa lahu ma a\'ta, wa kullu '
                             'shay\'in \'indahu bi-ajalin musamma" (Sahih al-Bukhari 1284). '
                             "The community also feeds the bereaved: when Ja'far ibn Abi "
                             "Talib was killed at Mu'tah in 8 AH, the Prophet ﷺ told his "
                             "family to make food for Ja'far's household, since they were "
                             'occupied with their loss (reported in the Sunan) [T].\n'
                             '\n'
                             'Two misconceptions persist. The first treats death as a '
                             'taboo to be hushed, though the Prophet ﷺ said, "Remember '
                             'often the destroyer of pleasures" (Sunan al-Tirmidhi 2307, '
                             'graded hasan). The second confuses grief with what he '
                             'condemned: striking the cheeks, tearing garments, wailing '
                             'in the jahili manner (Sahih al-Bukhari 1294). What remains '
                             'is the funeral prayer, the procession, the grave, and the '
                             'supplication, a rehearsal the living perform for themselves '
                             'as much as the dead.',
                     ],
                 ],
        'text': [
                    'كُلُّ نَفۡسٖ ذَآئِقَةُ ٱلۡمَوۡتِۗ وَإِنَّمَا تُوَفَّوۡنَ '
                        'أُجُورَكُمۡ يَوۡمَ ٱلۡقِيَٰمَةِۖ فَمَن زُحۡزِحَ عَنِ ٱلنَّارِ '
                        'وَأُدۡخِلَ ٱلۡجَنَّةَ فَقَدۡ فَازَۗ وَمَا ٱلۡحَيَوٰةُ '
                        'ٱلدُّنۡيَآ إِلَّا مَتَٰعُ ٱلۡغُرُورِ',
                    'Every soul will taste death, and you will only be given your '
                        '[full] compensation on the Day of Resurrection. So he who is '
                        'drawn away from the Fire and admitted to Paradise has attained '
                        '[his desire]. And what is the life of this world except the '
                        'enjoyment of delusion',
                    '3:185',
                    'Death is universal; hope lies in Resurrection.',
                ],
        'hadith': [
                      "Whoever follows a Muslim's bier in faith, seeking reward, and "
                          'stays until prayer and burial are done returns with two '
                          'qirats, each like Mount Uhud.',
                      'Sahih al-Bukhari 1245',
                      'sahih',
                  ],
        'turn': 'The funeral prayer asks something of the living, not the dead. It '
                    'asks the community to show up, to stand quietly in rows for a person '
                    'beyond help, and to refuse the habit of treating death as an '
                    'embarrassment. It also asks you to prepare: learn the four takbirs, '
                    'the supplication, and the etiquette of grief before you are needed.',
        'slip': 'Some think Islam forbids mourning or that weeping betrays faith. The '
                    'Prophet ﷺ wept for his son Ibrahim, saying the eye sheds tears while '
                    'the heart grieves, yet condemning striking cheeks and tearing '
                    'clothes (Sahih al-Bukhari 1303, 1294). Grief is allowed; ritual '
                    'display is not.',
        'practice': "Read 'Allahumma ighfir lahu wa irhamhu' aloud each day this "
                        'week, and learn one line of its meaning to follow the imam at a '
                        'funeral.',
        'recap': [
                     'Salat al-janazah is fard kifayah, owed by the community.',
                     'Four takbirs, no ruku, no sujud, no adhan.',
                     'Takbirs frame praise, salawat, supplication for the dead.',
                     'Grief is allowed; wailing and tearing clothes are not.',
                     "Qur'an 3:185 points every death to Resurrection.",
                 ],
        'check': [
                     [
                         'What does fard kifayah mean?',
                         'A communal obligation: enough performers lift it from the '
                             'rest; if none pray, the community bears the sin.',
                     ],
                     [
                         'How does the funeral prayer differ from the five daily '
                             'prayers?',
                         'No adhan, iqamah, ruku, or sujud. Worshippers stand while '
                             'the imam says takbirs, and no time is sun-linked.',
                     ],
                     [
                         'What mourning limits and condemned acts did the Prophet '
                             'teach?',
                         'A woman mourns three days at most, except for her husband: '
                             'four months and ten days. He condemned striking cheeks, '
                             'tearing clothes, and wailing.',
                     ],
                 ],
        'key_terms': [
                         [
                             'Fard kifayah',
                             'A communal obligation discharged from the rest once a '
                                 'sufficient number of Muslims perform it.',
                         ],
                         [
                             'Fard ayn',
                             'An individual obligation every legally responsible '
                                 'Muslim must perform personally.',
                         ],
                         [
                             'Salat al-janazah',
                             'The funeral prayer offered standing over a deceased '
                                 'Muslim before burial, without ruku or sujud.',
                         ],
                         [
                             'Takbir',
                             "The pronouncement 'Allahu akbar' that opens the funeral "
                                 'prayer and marks its four stages.',
                         ],
                         [
                             'Jahiliyyah',
                             'The pre-Islamic era of ignorance; used here for the '
                                 'wailing and garment-tearing the Prophet condemned.',
                         ],
                     ],
        'sources': [
                       {
                           'citation': "Qur'an 3:185",
                           'kind': 'quran',
                           'grade': 'quran',
                           'url': '',
                           'note': 'Every soul tastes death; reward awaits '
                                       'Resurrection.',
                       },
                       {
                           'citation': 'Sahih al-Bukhari 1245',
                           'kind': 'hadith',
                           'grade': 'sahih',
                           'url': '',
                           'note': 'Two qirats for following the bier to burial.',
                       },
                       {
                           'citation': 'Sahih Muslim 954',
                           'kind': 'hadith',
                           'grade': 'sahih',
                           'url': '',
                           'note': "Prophet's funeral prayer and its supplication.",
                       },
                       {
                           'citation': 'Al-Mughni by Ibn Qudamah',
                           'kind': 'book',
                           'grade': 'scholarly',
                           'url': '',
                           'note': 'Classical Hanbali funeral and mourning law.',
                       },
                   ],
        'quiz': [
                    {
                        'text': 'What legal category does Sunni jurisprudence assign '
                                    'to the funeral prayer?',
                        'options': [
                                       'Fard ayn, a personal duty',
                                       "Sunan mu'akkadah, a confirmed practice",
                                       'Fard kifayah, a communal obligation',
                                       'Mubah, merely permissible',
                                   ],
                        'correct_index': 2,
                        'explanation': 'Sunni schools classify Salat al-janazah as '
                                           'fard kifayah: enough performers lift the duty '
                                           'from the rest. Fard ayn is the category for '
                                           'individual duties such as the five daily '
                                           'prayers.',
                        'section': 'Fard Kifayah: A Duty the Community Owes Its Dead',
                        'difficulty': 'easy',
                    },
                    {
                        'text': 'What follows the fourth takbir in the standard '
                                    'funeral prayer?',
                        'options': [
                                       'A brief pause and the taslim',
                                       'Bowing and two prostrations',
                                       'The recitation of Surat al-Baqarah',
                                       'A second adhan and iqamah',
                                   ],
                        'correct_index': 0,
                        'explanation': 'The schools agree on four takbirs, though '
                                           'reports of five exist. After the fourth, '
                                           'worshippers pause briefly and pronounce the '
                                           'taslim; there is no ruku or sujud.',
                        'section': 'Four Takbirs, No Bowing: The Shape of the Rite',
                        'difficulty': 'easy',
                    },
                    {
                        'text': 'Why does the funeral prayer direct attention to the '
                                    'Resurrection?',
                        'options': [
                                       'Because it is offered only at sunrise',
                                       'Because it asks God for the reward and '
                                           "outcome described in Qur'an 3:185",
                                       'Because the congregation recites the whole '
                                           "Qur'an",
                                       'Because the deceased prays for the living '
                                           'from the grave',
                                   ],
                        'correct_index': 1,
                        'explanation': "Qur'an 3:185 presents death as universal and "
                                           'shifts focus to the Resurrection, where '
                                           'reward is given. The funeral prayer asks God '
                                           "for that good outcome on the deceased's "
                                           'behalf.',
                        'section': "Every Soul Will Taste Death: The Qur'anic Frame",
                        'difficulty': 'medium',
                    },
                    {
                        'text': "What distinction does the Prophet's grief for "
                                    'Ibrahim establish?',
                        'options': [
                                       'Weeping is forbidden, while lamentation is '
                                           'disliked',
                                       'Both weeping and lamentation are required',
                                       'Only men may weep; women must remain silent',
                                       'Weeping reflects grief and is permitted; '
                                           'striking cheeks and tearing clothes are '
                                           'condemned',
                                   ],
                        'correct_index': 3,
                        'explanation': "The Prophet wept at his son's death and said "
                                           'the eye sheds tears and the heart grieves, '
                                           'yet he condemned striking cheeks and tearing '
                                           'garments as jahili lamentation.',
                        'section': 'Three Days of Mourning, a Lifetime of Reminder',
                        'difficulty': 'medium',
                    },
                    {
                        'text': 'A traveller reaches town after the community has '
                                    'already prayed the funeral prayer. What does fard '
                                    'kifayah mean for him?',
                        'options': [
                                       'He bears no individual obligation; the valid '
                                           'communal prayer discharged it',
                                       'He must repeat the prayer alone as a personal '
                                           'duty',
                                       'He must pay a financial substitute',
                                       'He must wait for another death to complete a '
                                           'quota',
                                   ],
                        'correct_index': 0,
                        'explanation': 'Fard kifayah is discharged once enough '
                                           'Muslims perform it, unlike fard ayn, which '
                                           "remains each person's responsibility. The "
                                           "community's valid prayer already lifted the "
                                           'duty.',
                        'section': 'Fard Kifayah: A Duty the Community Owes Its Dead',
                        'difficulty': 'hard',
                    },
                    {
                        'text': 'A speaker claims the funeral prayer is fard ayn, so '
                                    'every Muslim owes it for every death. Which evidence '
                                    'best corrects him?',
                        'options': [
                                       'One ungraded report in Sunan al-Tirmidhi',
                                       'The local custom that only men attend funerals',
                                       "The four Sunni schools' classification as "
                                           'fard kifayah, supported by the funeral texts',
                                       'The absence of adhan and iqamah in the '
                                           'funeral prayer',
                                   ],
                        'correct_index': 2,
                        'explanation': 'The claim confuses fard kifayah with fard '
                                           'ayn. All four Sunni schools classify the '
                                           'funeral prayer as communal, and its texts tie '
                                           'reward to participation, not individual '
                                           'obligation.',
                        'section': 'Fard Kifayah: A Duty the Community Owes Its Dead',
                        'difficulty': 'hard',
                    },
                ],
    },

    'Night prayer': {
        'one_line': 'Voluntary night prayer transforms quiet pre-dawn hours into '
                        'sustainable, intimate devotion when anchored in prophetic '
                        'moderation and consistent practice.',
        'objectives': [
                          'Distinguish between the broader scope of qiyam al-layl and '
                              'the sleep-interrupted practice of tahajjud.',
                          "Describe the Prophet's night prayer structure, including "
                              "his rak'ah count and balanced posture lengths.",
                          "Compare the Hanafi, Maliki, Shafi'i, and Hanbali rulings "
                              'on the legal status and performance of witr.',
                          'Explain the prophetic origin and historical development of '
                              'congregational tarawih during Ramadan.',
                      ],
        'hook': 'The house is finally silent, the phone is face down, and dawn is '
                    'still two hours away. Most people guard those hours for '
                    'uninterrupted sleep, yet generations of believers have treated them '
                    'as the most valuable appointment of the day. What turns waking in '
                    'the dark from a grueling chore into a source of calm?',
        'beats': [
                     [
                         'Defining Qiyam al-Layl and Tahajjud',
                         '**Qiyam al-layl** literally means standing in the night and '
                             'refers broadly to any voluntary worship performed between '
                             'the Isha prayer and the break of dawn at Fajr. This '
                             "encompasses voluntary salah, Qur'anic recitation, dhikr, "
                             'and supplication. **Tahajjud** is a more specific term, '
                             'derived from the Arabic root meaning to wake from sleep, '
                             'and most jurists apply it to voluntary night prayer offered '
                             'after having slept for some portion of the night. Because '
                             'every tahajjud prayer is part of qiyam al-layl, the two '
                             'terms overlap in everyday speech, yet the distinction '
                             'highlights the effort of interrupting rest for worship.\n'
                             '\n'
                             "The Qur'an praises those who leave their beds to call upon "
                             'their Lord in fear and hope, as described in Surah '
                             'al-Sajdah (32:16). Unlike the five daily obligatory '
                             'prayers, night prayer is supererogatory for the Muslim '
                             'community, though it carries immense spiritual weight. Its '
                             'window begins immediately after Isha is prayed and closes '
                             'at true dawn (al-fajr al-sadiq). For those who find it '
                             'difficult to wake before dawn, praying shortly after Isha '
                             'still counts as qiyam al-layl, while those who sleep first '
                             'and rise later fulfill the specific practice of tahajjud. '
                             'This built-in flexibility ensures that night worship '
                             'remains accessible across different work schedules, '
                             'seasonal night lengths, and stages of life without losing '
                             'its core purpose of quiet, private devotion.',
                     ],
                     [
                         "Prophetic Practice and Qur'anic Foundations",
                         "The Qur'an commands the Prophet Muhammad ﷺ directly in "
                             'Surah al-Isra (17:79) to rise from sleep for tahajjud as an '
                             'additional devotion, promising him a praised station (maqam '
                             'mahmud). Earlier in the Meccan period, Surah al-Muzzammil '
                             '(73:1-8) instructed him and his companions to stand in '
                             'prayer for half the night, or a little less or more, '
                             "reciting the Qur'an in measured, deliberate tones. That "
                             'passage explains that night hours leave a deeper impression '
                             'on the heart and make recitation clearer than the '
                             'distractions of daytime.\n'
                             '\n'
                             'Hadith collections preserve detailed accounts of how the '
                             'Prophet ﷺ performed this prayer. In Sahih al-Bukhari (1120) '
                             'and Sahih Muslim (728), his night prayer is reported as '
                             "eleven rak'ahs, including witr, and on other occasions "
                             "thirteen rak'ahs, often prayed in sets of two followed by a "
                             "single odd rak'ah. Although the number of units was "
                             'moderate, he lengthened the standing considerably, reciting '
                             "long surahs such as al-Baqarah, Ali 'Imran, and al-Nisa in "
                             'a single night. When his feet swelled from prolonged '
                             'standing, he famously asked whether he should not be a '
                             'grateful servant. In Medina, his practice balanced length '
                             'with composure: his bowing, rising, and prostrations nearly '
                             'matched the length of his standing, turning the quiet hours '
                             'before dawn into sustained, unhurried communion with God '
                             'rather than a rushed or mechanical routine.',
                     ],
                     [
                         'Witr Rulings and the Last Third of the Night',
                         '**Witr** (literally "odd-numbered") seals the night prayer '
                             "with an odd number of rak'ahs, most commonly one or three. "
                             'Among the four Sunni legal schools, its legal status '
                             'differs. The Hanafi school classifies witr as **wajib** '
                             '(necessary), meaning it is a binding duty just below an '
                             'explicit fard obligation, and is typically prayed as three '
                             "connected rak'ahs with a single salam. By contrast, the "
                             "Maliki, Shafi'i, and Hanbali schools classify witr as a "
                             "strongly emphasized sunnah (**sunnah mu'akkadah**), "
                             "allowing it to be prayed as one rak'ah or as two followed "
                             'by one.\n'
                             '\n'
                             'Timing also shapes the spiritual quality of night worship. '
                             'Prophetic narrations highlight the **last third of the '
                             'night**—calculated by dividing the time between Maghrib and '
                             'Fajr into three equal parts—as a special period when Allah '
                             'responds to those who call upon Him, ask for forgiveness, '
                             'and seek His bounty. For this reason, scholars recommend '
                             "making personal **du'a** during this window, whether in "
                             'sujud, after tashahhud, or following witr. Those who know '
                             'they will wake before Fajr are encouraged to delay witr '
                             'until the end of their tahajjud, whereas those who fear '
                             'sleeping through dawn should pray witr before going to bed. '
                             'In all cases, the believer is advised to treat the closing '
                             'odd unit as the natural seal of night worship, aligning '
                             'personal devotion with prophetic guidance.',
                     ],
                     [
                         'Moderation and the History of Tarawih',
                         'A common misconception is that night prayer requires '
                             'exhausting oneself every evening. The Prophet ﷺ explicitly '
                             'warned against making voluntary worship a burden, reminding '
                             'his companions that the most beloved deeds to Allah are '
                             'those done consistently, even if small. If someone feels '
                             'overcome by sleep, they should rest rather than force '
                             'themselves through unfocused recitation. Consistency with '
                             "two or four calm rak'ahs far outweighs an occasional "
                             'marathon that leads to burnout or missed Fajr. Night prayer '
                             'is meant to nourish the soul, not become a source of guilt '
                             'or physical strain.\n'
                             '\n'
                             'During Ramadan, night prayer takes a communal form known as '
                             '**tarawih** (from "resting" between sets of rak\'ahs). The '
                             'Prophet ﷺ led his companions in congregational night prayer '
                             'for a few nights in Medina, then stopped out of concern '
                             'that it might be made obligatory upon the community. Years '
                             'later, during his caliphate, Umar ibn al-Khattab observed '
                             "Muslims praying in scattered small groups in the Prophet's "
                             'Mosque and unified them behind a single reciter, Ubayy ibn '
                             "Ka'b. Over the following centuries, Sunni communities "
                             'maintained tarawih in congregation—commonly eight or twenty '
                             "rak'ahs—preserving both the prophetic spirit of Ramadan "
                             'nights and the principle of manageable, joyful worship. '
                             'Whether prayed in a mosque or at home, tarawih remains a '
                             'voluntary Ramadan tradition that invites believers into '
                             'regular night worship.',
                     ],
                 ],
        'text': [
                    'وَمِنَ ٱلَّيۡلِ فَتَهَجَّدۡ بِهِۦ نَافِلَةٗ لَّكَ عَسَىٰٓ أَن '
                        'يَبۡعَثَكَ رَبُّكَ مَقَامٗا مَّحۡمُودٗا',
                    'And from [part of] the night, pray with it as additional '
                        '[worship] for you; it is expected that your Lord will resurrect '
                        'you to a praised station',
                    '17:79',
                    'Notice that the verse links rising from sleep directly to an '
                        'elevated spiritual station, framing night prayer as an extra '
                        'gift rather than a heavy burden.',
                ],
        'hadith': [
                      "The Prophet used to pray eleven rak'ahs at night, and that was "
                          'his regular prayer.',
                      'Sahih al-Bukhari 1120',
                      'H — sahih',
                  ],
        'turn': 'Night prayer invites you to reclaim a small portion of the dark '
                    'hours for unhurried conversation with Allah. Rather than aiming for '
                    'an exhausting marathon, choose a realistic time—either shortly after '
                    'Isha or fifteen minutes before Fajr—and guard it with consistency. '
                    'Let the quietness of the room slow your recitation and lengthen your '
                    'prostration, turning private worship into a steady anchor for your '
                    'entire day.',
        'slip': 'Many assume night prayer only counts if you sleep first and wake '
                    'before dawn, or that it requires standing for hours. In reality, '
                    'qiyam al-layl begins immediately after Isha, and the Prophet '
                    'explicitly warned against making voluntary worship a burden. Two '
                    "calm, consistent rak'ahs outweigh an occasional exhausting vigil "
                    'that causes you to miss Fajr.',
        'practice': "This week, pray two voluntary rak'ahs plus one rak'ah of witr "
                        'before sleeping on three nights, or wake fifteen minutes before '
                        "Fajr on two mornings for quiet du'a.",
        'recap': [
                     'Qiyam al-layl covers all night worship between Isha and Fajr.',
                     'Tahajjud specifically refers to voluntary night prayer offered '
                         'after sleeping.',
                     "The Prophet prayed eleven or thirteen rak'ahs with unhurried, "
                         'balanced postures.',
                     "Witr is wajib in the Hanafi school and sunnah mu'akkadah "
                         'elsewhere.',
                     'Consistent, moderate night prayer outweighs exhausting vigils '
                         'that risk missing Fajr.',
                 ],
        'check': [
                     [
                         'How does tahajjud differ from qiyam al-layl?',
                         'Qiyam al-layl includes any voluntary worship between Isha '
                             'and Fajr, whereas tahajjud specifically refers to praying '
                             'after having slept for part of the night.',
                     ],
                     [
                         'How do the four Sunni schools classify witr prayer?',
                         'The Hanafi school classifies witr as wajib, typically '
                             "prayed as three connected rak'ahs, while the Maliki, "
                             "Shafi'i, and Hanbali schools classify it as sunnah "
                             "mu'akkadah.",
                     ],
                     [
                         'Why did the Prophet stop leading tarawih in congregation?',
                         'He stopped leading it after a few nights out of concern '
                             'that congregational tarawih might be made obligatory upon '
                             'the Muslim community.',
                     ],
                 ],
        'key_terms': [
                         [
                             'Qiyam al-Layl',
                             "Any voluntary worship, including prayer, Qur'an "
                                 "recitation, dhikr, or du'a, performed between Isha and "
                                 'Fajr.',
                         ],
                         [
                             'Tahajjud',
                             'Voluntary night prayer performed specifically after '
                                 'waking from sleep during the night.',
                         ],
                         [
                             'Witr',
                             "The odd-numbered prayer, commonly one or three rak'ahs, "
                                 "that seals a Muslim's night worship.",
                         ],
                         [
                             'Last Third of the Night',
                             'The final third of the span between Maghrib and Fajr, '
                                 'highlighted in hadith as a prime time for answered '
                                 "du'a.",
                         ],
                         [
                             'Tarawih',
                             'Voluntary congregational night prayers performed during '
                                 'Ramadan, named for the brief rests taken between sets.',
                         ],
                     ],
        'sources': [
                       {
                           'citation': "Qur'an 17:79",
                           'kind': 'quran',
                           'grade': 'quran',
                           'url': '',
                           'note': 'Commands the Prophet to perform tahajjud for a '
                                       'praised station.',
                       },
                       {
                           'citation': "Qur'an 73:1-8",
                           'kind': 'quran',
                           'grade': 'quran',
                           'url': '',
                           'note': 'Describes standing in night prayer and measured '
                                       "Qur'anic recitation.",
                       },
                       {
                           'citation': 'Sahih al-Bukhari 1120',
                           'kind': 'hadith',
                           'grade': 'sahih',
                           'url': '',
                           'note': "Reports the Prophet's regular eleven-rak'ah night "
                                       'prayer.',
                       },
                       {
                           'citation': 'Sahih Muslim 728',
                           'kind': 'hadith',
                           'grade': 'sahih',
                           'url': '',
                           'note': "Details the Prophet's night prayer structure and "
                                       'witr.',
                       },
                   ],
        'quiz': [
                    {
                        'text': 'When does the time window for qiyam al-layl begin '
                                    'and end?',
                        'options': [
                                       'From midnight until sunrise',
                                       'From after Isha until true dawn (Fajr)',
                                       'From Maghrib until midnight',
                                       'Only during the last third of the night',
                                   ],
                        'correct_index': 1,
                        'explanation': 'Qiyam al-layl spans the entire night after '
                                           'Isha until true dawn; midnight and the last '
                                           'third are subsets, while Maghrib precedes '
                                           'Isha.',
                        'section': 'Defining Qiyam al-Layl and Tahajjud',
                        'difficulty': 'easy',
                    },
                    {
                        'text': "How many rak'ahs did the Prophet regularly pray at "
                                    'night, including witr?',
                        'options': [
                                       "Eleven or thirteen rak'ahs",
                                       "Exactly twenty-three rak'ahs",
                                       "Five or seven rak'ahs",
                                       "Forty rak'ahs in sets of four",
                                   ],
                        'correct_index': 0,
                        'explanation': 'Sahih al-Bukhari 1120 and Sahih Muslim 728 '
                                           "report eleven or thirteen rak'ahs; the other "
                                           'counts do not match his regular practice.',
                        'section': "Prophetic Practice and Qur'anic Foundations",
                        'difficulty': 'easy',
                    },
                    {
                        'text': 'Why does Surah al-Muzzammil (73:1-8) highlight night '
                                    "hours for Qur'anic recitation?",
                        'options': [
                                       'Because daytime recitation is invalid',
                                       'Because night hours leave a deeper impression '
                                           'and make recitation clearer',
                                       'Because shorter surahs are reserved for '
                                           'daylight',
                                       'Because angels only record recitation after '
                                           'midnight',
                                   ],
                        'correct_index': 1,
                        'explanation': 'The passage explains that night hours leave a '
                                           'deeper impression on the heart and reduce '
                                           'daytime distractions, unlike the other '
                                           'fabricated claims.',
                        'section': "Prophetic Practice and Qur'anic Foundations",
                        'difficulty': 'medium',
                    },
                    {
                        'text': 'How do the Sunni legal schools differ regarding the '
                                    'ruling of witr?',
                        'options': [
                                       'All four schools consider it strictly fard',
                                       'The Hanafi school considers it wajib, while '
                                           "the other three consider it sunnah mu'akkadah",
                                       "The Shafi'i school considers it wajib, while "
                                           'the Hanafi school considers it optional',
                                       'Only the Maliki school permits praying it '
                                           'before sleep',
                                   ],
                        'correct_index': 1,
                        'explanation': 'Hanafi jurists classify witr as wajib, '
                                           "whereas Maliki, Shafi'i, and Hanbali jurists "
                                           "classify it as sunnah mu'akkadah.",
                        'section': 'Witr Rulings and the Last Third of the Night',
                        'difficulty': 'medium',
                    },
                    {
                        'text': 'A student knows they will likely sleep through their '
                                    'pre-dawn alarm. When should they pray witr?',
                        'options': [
                                       'Skip witr entirely until the weekend',
                                       'Pray witr before going to bed',
                                       'Pray witr after Fajr as a makeup',
                                       "Wait until sunrise and pray four rak'ahs",
                                   ],
                        'correct_index': 1,
                        'explanation': 'Those who fear sleeping through dawn are '
                                           'advised to pray witr before bed, whereas '
                                           'delaying it suits those confident they will '
                                           'wake.',
                        'section': 'Witr Rulings and the Last Third of the Night',
                        'difficulty': 'medium',
                    },
                    {
                        'text': 'Which companion unified the Muslims in Medina behind '
                                    'a single reciter for tarawih?',
                        'options': [
                                       'Abu Bakr al-Siddiq',
                                       'Uthman ibn Affan',
                                       'Umar ibn al-Khattab',
                                       'Ali ibn Abi Talib',
                                   ],
                        'correct_index': 2,
                        'explanation': 'During his caliphate, Umar ibn al-Khattab '
                                           "unified scattered groups in the Prophet's "
                                           "Mosque behind Ubayy ibn Ka'b.",
                        'section': 'Moderation and the History of Tarawih',
                        'difficulty': 'hard',
                    },
                ],
    },

    'Supplication (dua)': {
        'one_line': "Du'a is not a last resort in crisis, but an act of worship that "
                        'expresses dependence on Allah.',
        'objectives': [
                          "Explain why du'a is classified as core worship rather than "
                              'a mere backup plan.',
                          "Identify Qur'anic principles of nearness, humility, and "
                              'restraint in supplication.',
                          'Apply prophetic etiquette, prime times of acceptance, and '
                              'Sunni positions on tawassul.',
                          'Guard the tongue against rash prayers and maintain '
                              "certainty in Allah's response.",
                      ],
        'hook': 'When a deadline collapses or a loved one falls ill, we often say, '
                    '"All we can do now is pray." Yet why do we treat calling on Allah as '
                    'a fallback after human effort fails, rather than the foundation of '
                    'every step we take?',
        'beats': [
                     [
                         "Du'a as Worship and Direct Address",
                         "In Islamic theology, **du'a** (supplication) is the direct "
                             'act of calling upon Allah with need, hope, and submission. '
                             'Far from being a last resort when worldly plans collapse, '
                             'it is the core expression of servitude. In a hadith graded '
                             "hasan in Jami' al-Tirmidhi (3372), the Prophet Muhammad ﷺ "
                             'stated, "Du\'a is worship" (*al-du\'a huwa al-\'ibadah*). By '
                             'naming supplication as worship itself, the Prophet ﷺ placed '
                             'asking Allah alongside prayer, fasting, and charity as an '
                             'act that honors the Creator and humbles the servant.\n'
                             '\n'
                             "The Qur'an reinforces this station in stark terms. In Surah "
                             'Ghafir (40:60), Allah commands: "Call upon Me; I will '
                             'respond to you. Indeed, those who disdain My worship will '
                             'enter Hell [rendered] contemptible." Refusing to ask Allah '
                             'is therefore treated not as self-reliance, but as pride. '
                             'Similarly, in Surah al-Furqan (25:77), Allah declares: '
                             '"Say, \'What would my Lord care for you if not for your '
                             'supplication?\'" Human worth before Allah is tied directly '
                             'to turning toward Him in dependence.\n'
                             '\n'
                             "Understanding du'a as worship reshapes how a believer "
                             'approaches hardship and ease. Even when a specific request '
                             "is delayed, the act of raising one's hands, lowering one's "
                             "pride, and acknowledging Allah's sovereignty fulfills the "
                             'purpose for which humanity was created. In Sunni practice, '
                             "du'a is thus both a personal refuge in crisis and a "
                             'constant, quiet discipline of the heart.',
                     ],
                     [
                         "Qur'anic Foundations of Nearness and Prayer",
                         "The Qur'an grounds supplication in Allah's immediate "
                             'nearness to His creation. In Surah al-Baqarah (2:186), '
                             'Allah says: "And when My servants ask you concerning Me, '
                             'indeed I am near. I respond to the invocation of the '
                             'supplicant when he calls upon Me." Unlike earthly rulers '
                             'who require gatekeepers, Allah hears every whisper '
                             'directly, requiring only sincerity and faith from the one '
                             'who calls.\n'
                             '\n'
                             "At the same time, the Qur'an sets clear boundaries for how "
                             "that call should be made. Surah al-A'raf (7:55-56) "
                             'instructs believers: "Call upon your Lord in humility and '
                             'privately; indeed, He does not like transgressors. And '
                             'cause not corruption upon the earth after its reformation. '
                             'And invoke Him in fear and aspiration. Indeed, the mercy of '
                             'Allah is near to the doers of good." Supplication is '
                             'therefore paired with moral restraint, inner awe, and hope '
                             'rather than entitlement or loud display.\n'
                             '\n'
                             'The prophets themselves model this balance in their '
                             'recorded prayers. In Surah Ibrahim (14:40-41), Prophet '
                             'Ibrahim prays: "My Lord, make me an establisher of prayer, '
                             'and from my descendants. Our Lord, and accept my '
                             'supplication. Our Lord, forgive me and my parents and the '
                             'believers the Day the account is established." His words '
                             'weave together obedience, family concern, and mercy for the '
                             'wider community. Every believer can echo that pattern when '
                             'asking for steadfastness, family guidance, and pardon.',
                     ],
                     [
                         'Etiquette, Times of Acceptance, and Tawassul',
                         'Prophetic tradition outlines clear **etiquette** for '
                             'supplication. A believer begins by praising Allah and '
                             'sending blessings upon the Prophet ﷺ, then asks with '
                             'humility, certainty of response, and earnest urgency. '
                             "Confessing one's need and shortcomings opens the heart, "
                             'while avoiding wrongdoing and unlawful earnings protects '
                             'the prayer from being hindered. Raising clean hands with a '
                             'repentant heart is therefore part of the supplication '
                             'itself.\n'
                             '\n'
                             'Certain moments carry heightened promise of acceptance. '
                             'These include the last third of the night, the interval '
                             'between the *adhan* and the *iqamah*, while fasting, during '
                             '*sujud* (prostration) in prayer, and on Friday, when an '
                             'hour of acceptance occurs. Prioritizing these times trains '
                             'the believer to anchor daily life around worship rather '
                             "than impulse. In each of these moments, the believer's "
                             "humility meets Allah's promised generosity.\n"
                             '\n'
                             'Scholars also discuss **tawassul**—seeking nearness to '
                             'Allah through a valid means. All Sunni schools agree on '
                             'invoking Allah by His beautiful names and attributes, by '
                             "one's own sincere righteous deeds, or by asking a living "
                             "righteous person to pray on one's behalf. Regarding seeking "
                             'Allah by the status or honor (*jah*) of the Prophet ﷺ, many '
                             "scholars across the Hanafi, Maliki, Shafi'i, and Hanbali "
                             'schools permit it as a form of reverence, while others, '
                             'especially in the Athari and later Hanbali tradition, '
                             'restrict tawassul to his lifetime and his own supplication. '
                             'Both views remain within recognized Sunni jurisprudence.',
                     ],
                     [
                         "Guarding the Tongue and Applying Du'a Daily",
                         "Because du'a is powerful, the Prophet ﷺ warned believers to "
                             'guard their tongues in moments of frustration. He forbade '
                             "making du'a against oneself, one's children, or one's "
                             'property, lest a rash curse coincide with an hour when '
                             "Allah grants requests. Anger at a child's misbehavior or a "
                             'personal setback must never turn into a prayer for harm. '
                             'Instead, training the tongue to say "May Allah guide you" '
                             'or "Allah is sufficient for us" turns friction into '
                             'blessing.\n'
                             '\n'
                             "A common misconception is that a du'a goes unanswered when "
                             'the exact request does not materialize immediately. Sunni '
                             'teaching clarifies that Allah responds in one of three '
                             'ways: He grants what was asked, averts an equivalent harm '
                             'from the servant, or stores the reward for the Day of '
                             'Judgment. Impatience—saying "I prayed and was not '
                             'answered"—undermines the very certainty that du\'a requires.\n'
                             '\n'
                             'Applying this teaching means pairing lawful effort with '
                             'steady, disciplined supplication. A believer plans their '
                             'work, seeks lawful provision, and then places the outcome '
                             "in Allah's hands. Neither effort without prayer nor prayer "
                             'without effort reflects the prophetic example. By building '
                             "a daily rhythm of du'a around the five prayers, fasting, "
                             'and the final third of the night, the heart stays anchored '
                             'in gratitude during ease and in patient hope during trial. '
                             "In every season, du'a keeps the servant connected to the "
                             'One who hears.',
                     ],
                 ],
        'text': [
                    'وَإِذَا سَأَلَكَ عِبَادِي عَنِّي فَإِنِّي قَرِيبٌۖ أُجِيبُ '
                        'دَعۡوَةَ ٱلدَّاعِ إِذَا دَعَانِۖ فَلۡيَسۡتَجِيبُواْ لِي '
                        'وَلۡيُؤۡمِنُواْ بِي لَعَلَّهُمۡ يَرۡشُدُونَ',
                    'And when My servants ask you, [O Muhammad], concerning Me - '
                        'indeed I am near. I respond to the invocation of the supplicant '
                        'when he calls upon Me. So let them respond to Me [by obedience] '
                        'and believe in Me that they may be [rightly] guided',
                    '2:186',
                    'Notice that Allah answers directly without an intermediary, '
                        'emphasizing immediate nearness to the sincere caller.',
                ],
        'hadith': [
                      "Du'a is worship.",
                      "Jami' al-Tirmidhi 3372",
                      'H — hasan',
                  ],
        'turn': 'Pause before treating prayer as an emergency measure. Begin your '
                    'daily routine by praising Allah, sending blessings upon the Prophet '
                    'ﷺ, and confessing your need with humility. Pair your lawful planning '
                    'with earnest supplication during moments of promised acceptance, '
                    'such as sujud or between adhan and iqamah. When frustration rises, '
                    'discipline your tongue to ask for guidance rather than harm, '
                    "trusting that Allah's wisdom governs every outcome.",
        'slip': "Many believers assume a du'a was rejected if the exact request does "
                    'not appear immediately. In reality, saying "I prayed and was not '
                    'answered" contradicts prophetic teaching. Sunni scholarship explains '
                    'that Allah responds in one of three ways: granting the request, '
                    'averting an equivalent harm, or storing the reward for the Day of '
                    'Judgment.',
        'practice': 'Choose one daily prayer this week to pause between the adhan and '
                        'iqamah. Praise Allah, send blessings on the Prophet ﷺ, and make '
                        "one sincere du'a for yourself and your family.",
        'recap': [
                     "Du'a is core worship, not a last resort.",
                     'Allah hears every sincere call directly without gatekeepers.',
                     'Prophetic etiquette pairs praise and humility with lawful '
                         'earnings.',
                     'Sunni schools agree on tawassul via names and deeds.',
                     'Never pray against yourself, your children, or your property.',
                 ],
        'check': [
                     [
                         "Why does refusing to make du'a reflect pride rather than "
                             'self-reliance?',
                         'Surah Ghafir (40:60) links disdaining supplication to '
                             "disdaining Allah's worship, showing that refusing to ask "
                             'denies our dependence on the Creator.',
                     ],
                     [
                         "What are the three ways Allah responds to a sincere du'a?",
                         'Allah either grants what was asked, averts an equivalent '
                             'harm from the servant, or stores the reward for the Day of '
                             'Judgment.',
                     ],
                     [
                         'Where do Sunni schools agree and differ on tawassul?',
                         'All agree on invoking Allah by His names, good deeds, or a '
                             "living person's prayer, while differing on using the "
                             "Prophet's status.",
                     ],
                 ],
        'key_terms': [
                         [
                             "Du'a",
                             'Direct supplication to Allah expressing need, hope, and '
                                 'servitude.',
                         ],
                         [
                             "Al-'Ibadah",
                             'Worship; acts of obedience and humility performed '
                                 'solely for Allah.',
                         ],
                         [
                             'Tawassul',
                             'Seeking nearness to Allah through a valid, sanctioned '
                                 'means.',
                         ],
                         [
                             'Sujud',
                             'Prostration in prayer, a posture of utmost humility and '
                                 'closeness.',
                         ],
                         [
                             'Adhan and Iqamah',
                             'The call to prayer and the second call signaling '
                                 "prayer's start.",
                         ],
                     ],
        'sources': [
                       {
                           'citation': "Qur'an 2:186",
                           'kind': 'quran',
                           'grade': 'quran',
                           'url': '',
                           'note': "Establishes Allah's direct nearness and response "
                                       'to the supplicant.',
                       },
                       {
                           'citation': "Qur'an 40:60",
                           'kind': 'quran',
                           'grade': 'quran',
                           'url': '',
                           'note': 'Commands supplication and warns against '
                                       "disdaining Allah's worship.",
                       },
                       {
                           'citation': "Jami' al-Tirmidhi 3372",
                           'kind': 'hadith',
                           'grade': 'hasan',
                           'url': '',
                           'note': "Establishes that du'a itself is worship.",
                       },
                       {
                           'citation': "Qur'an 7:55-56",
                           'kind': 'quran',
                           'grade': 'quran',
                           'url': '',
                           'note': 'Teaches humility, privacy, fear, and hope in '
                                       'supplication.',
                       },
                   ],
        'quiz': [
                    {
                        'text': "According to Jami' al-Tirmidhi 3372, how did the "
                                    "Prophet ﷺ define du'a?",
                        'options': [
                                       "Du'a is worship",
                                       "Du'a is a last resort",
                                       "Du'a is optional charity",
                                       "Du'a is silent reflection",
                                   ],
                        'correct_index': 0,
                        'explanation': 'The hadith states "Du\'a is worship," placing '
                                           'it alongside core acts of devotion rather '
                                           'than an optional backup.',
                        'section': "Du'a as Worship and Direct Address",
                        'difficulty': 'easy',
                    },
                    {
                        'text': 'Which set of moments is highlighted as a prime time '
                                    "for du'a acceptance?",
                        'options': [
                                       'Only during Ramadan nights',
                                       'Between adhan and iqamah, in sujud, and while '
                                           'fasting',
                                       'Immediately after worldly arguments',
                                       'Only at sunrise on Mondays',
                                   ],
                        'correct_index': 1,
                        'explanation': 'Prophetic tradition highlights sujud, '
                                           'fasting, Friday, the last third of the night, '
                                           'and between adhan and iqamah.',
                        'section': 'Etiquette, Times of Acceptance, and Tawassul',
                        'difficulty': 'easy',
                    },
                    {
                        'text': 'What does Surah Ghafir (40:60) imply about a person '
                                    'who refuses to ask Allah for anything?',
                        'options': [
                                       'They show admirable self-reliance',
                                       'They are excused from worship',
                                       'They display pride by disdaining worship',
                                       'They only need to pray in crisis',
                                   ],
                        'correct_index': 2,
                        'explanation': 'The verse warns that those who disdain '
                                           "Allah's worship enter Hell, showing that "
                                           'refusing to ask is pride.',
                        'section': "Du'a as Worship and Direct Address",
                        'difficulty': 'medium',
                    },
                    {
                        'text': "How do Sunni schools view tawassul through Allah's "
                                    "names or one's own righteous deeds?",
                        'options': [
                                       'Only the Hanafi school permits it',
                                       'It is universally rejected as innovation',
                                       'It is restricted to scholars alone',
                                       'All Sunni schools agree it is valid',
                                   ],
                        'correct_index': 3,
                        'explanation': 'All Sunni schools agree on invoking Allah by '
                                           "His names, one's good deeds, or a living "
                                           "person's prayer.",
                        'section': 'Etiquette, Times of Acceptance, and Tawassul',
                        'difficulty': 'medium',
                    },
                    {
                        'text': "A parent feels overwhelmed by a child's misbehavior "
                                    'and is tempted to utter a harsh curse. What should '
                                    'they do instead?',
                        'options': [
                                       'Ask Allah to guide the child',
                                       "Make a quick du'a for punishment",
                                       "Stop making du'a for the family",
                                       'Wait until anger turns to despair',
                                   ],
                        'correct_index': 0,
                        'explanation': "The Prophet ﷺ forbade praying against one's "
                                           'children, teaching believers to ask for '
                                           'guidance instead of harm.',
                        'section': "Guarding the Tongue and Applying Du'a Daily",
                        'difficulty': 'medium',
                    },
                    {
                        'text': 'What is the scholarly grade of the hadith "Du\'a is '
                                    'worship" in Jami\' al-Tirmidhi (3372)?',
                        'options': [
                                       'Daif',
                                       'Hasan',
                                       'Disputed',
                                       'Mutawatir',
                                   ],
                        'correct_index': 1,
                        'explanation': "The hadith in Jami' al-Tirmidhi (3372) is "
                                           'graded hasan, not daif, disputed, or '
                                           'mutawatir.',
                        'section': "Du'a as Worship and Direct Address",
                        'difficulty': 'hard',
                    },
                ],
    },

    'Remembrance (dhikr)': {
        'one_line': "Authentic remembrance anchors the believer's heart against "
                        'heedlessness through prophetic daily formulas practiced with '
                        'presence of mind.',
        'objectives': [
                          'Explain how dhikr counters heedlessness and brings '
                              'tranquility to the heart.',
                          "Identify the Qur'anic commands and prophetic standards "
                              'that govern regular remembrance.',
                          'Apply the timed daily adhkar and five core phrases in '
                              'their proper contexts.',
                          'Distinguish between Sunnah-based remembrance and contrived '
                              'group rituals lacking prophetic precedent.',
                      ],
        'hook': 'You sit in traffic, check your phone between tasks, and rush through '
                    'prayer, yet your chest still feels tight. Why does a busy day leave '
                    'the heart so restless? When Allah is absent from our attention, even '
                    'productive hours can quietly feed inner anxiety.',
        'beats': [
                     [
                         'What Remembrance Means for the Heart',
                         'In Islamic practice, **dhikr** means bringing Allah to mind '
                             'with the heart and expressing that awareness on the tongue. '
                             'It is not merely repeating syllables while the mind '
                             'wanders, nor is it a specialized ritual reserved for '
                             "scholars. Rather, it is the believer's steady anchor "
                             'against **heedlessness** (*ghaflah*), the gradual drift '
                             'into treating daily life as if Allah were absent. When a '
                             'person remembers Allah while working, walking, or resting, '
                             'ordinary moments become acts of worship.\n'
                             '\n'
                             "The Qur'an links this remembrance directly to inner "
                             'stability. Allah states in Surah al-Ra\'d: "Verily, in the '
                             'remembrance of Allah do hearts find rest" (13:28). A heart '
                             'scattered across worldly worries cannot settle until it '
                             'recognizes its Creator. Anxiety often grows when the heart '
                             'attaches its security to things that shift—wealth, status, '
                             'or human approval. Turning the heart back to the One who '
                             'never changes quiets that restlessness.\n'
                             '\n'
                             'Remembrance also carries a reciprocal promise. In Surah '
                             'al-Baqarah, Allah commands: "So remember Me; I will '
                             'remember you" (2:152). Scholars explain that Allah\'s '
                             'remembrance of His servant means granting mercy, guidance, '
                             'and protection. If the tongue moves while the mind stays '
                             'elsewhere, the habit remains hollow. Yet this benefit '
                             'requires **presence of heart** alongside the spoken word. '
                             'Quantity matters in building consistency, but '
                             'quality—knowing what one is saying and to whom—gives dhikr '
                             'its life.',
                     ],
                     [
                         "Qur'anic Commands and Prophetic Standards",
                         "The Qur'an frames dhikr not as an optional extra, but as a "
                             'frequent duty. In Surah al-Ahzab, Allah addresses the '
                             'believers: "O you who have believed, remember Allah with '
                             'much remembrance, and exalt Him morning and afternoon" '
                             '(33:41-42). Here, **abundance** is paired with '
                             "**regularity**, anchoring the day's beginning and end in "
                             'conscious devotion.\n'
                             '\n'
                             'Remembrance also stands at the summit of formal worship. In '
                             "Surah al-'Ankabut, Allah declares that prayer restrains "
                             'from immorality and wrongdoing, and adds: "and the '
                             'remembrance of Allah is greater" (29:45). Classical '
                             'exegetes note two meanings here: that remembering Allah '
                             "inside prayer is its highest purpose, and that Allah's "
                             'remembrance of the worshipper is greater than the '
                             "worshipper's act. Conversely, Surah al-Munafiqun warns "
                             'against letting wealth and children divert a person from '
                             'remembering Allah, calling those who do so "the losers" '
                             '(63:9).\n'
                             '\n'
                             'The Prophet Muhammad (peace be upon him) modeled this '
                             'balance in Madinah, teaching concise, authentic formulas '
                             'rather than exhausting routines. In *Sahih al-Bukhari* and '
                             '*Sahih Muslim*, he taught that two phrases are light on the '
                             'tongue, heavy on the scale, and beloved to the Most '
                             'Merciful: *subhan Allahi wa bihamdihi, subhan '
                             "Allahil-'azim*. He also warned that a house in which Allah "
                             'is remembered compared to one where He is not is like the '
                             'living compared to the dead. Thus, prophetic practice ties '
                             'dhikr to daily life rather than rare, dramatic moments.',
                     ],
                     [
                         'Daily Adhkar and Core Prophetic Phrases',
                         'The Sunnah organizes remembrance around the natural rhythm '
                             'of the day. **Morning and evening adhkar**—recited after '
                             'Fajr and Asr—include Ayat al-Kursi (2:255), the last three '
                             "surahs of the Qur'an, and supplications seeking protection "
                             'and gratitude. **After obligatory prayers**, the believer '
                             'says *astaghfirullah* three times, then recites *subhan '
                             'Allah* thirty-three times, *alhamdulillah* thirty-three '
                             'times, and *Allahu akbar* thirty-three times, completing '
                             'the hundred with *la ilaha illa Allah wahdahu la sharika '
                             'lah*.\n'
                             '\n'
                             '**Before sleep**, the Prophet (peace be upon him) taught '
                             'believers to cup their hands, recite the three protective '
                             'surahs, and wipe over the body, followed by Ayat al-Kursi '
                             'and the same thirty-three-fold tasbih taught to Fatimah and '
                             'Ali. These **timed adhkar** (*adhkar muqayyadah*) shield '
                             'the day and night without requiring hours of isolation.\n'
                             '\n'
                             'Five core phrases form the backbone of daily dhikr. *Subhan '
                             'Allah* (glory be to Allah) declares Allah free of every '
                             'imperfection. *Alhamdulillah* (all praise belongs to Allah) '
                             'expresses gratitude for His blessings and wisdom. *Allahu '
                             'akbar* (Allah is the Greatest) puts worldly fears and '
                             'ambitions in their proper place. *La ilaha illa Allah* '
                             '(there is no deity worthy of worship except Allah) renews '
                             "pure monotheism. Finally, *astaghfirullah* (I seek Allah's "
                             'forgiveness) clears the heart of sin and arrogance. '
                             'Together, these five expressions cover awe, thanks, '
                             'humility, creed, and repentance—the complete posture of a '
                             'servant before Allah.',
                     ],
                     [
                         'Avoiding Invented Rites and Guarding Quality',
                         'Because worship in Islam is **tawqifi**—defined by '
                             'revelation rather than human invention—believers must '
                             'distinguish between permitted remembrance and contrived '
                             "rituals. Gathering to study the Qur'an, learn religion, or "
                             'remind one another of Allah is praised in authentic hadith. '
                             'By contrast, choreographed **group dhikr**—such as chanting '
                             'in unison to a rhythmic beat, swaying, or assigning fixed '
                             'counts and melodies not taught by the Prophet (peace be '
                             'upon him)—turns a simple act of devotion into an invented '
                             'rite.\n'
                             '\n'
                             'The Companions themselves corrected such innovations. In a '
                             "well-known report in *Sunan al-Darimi*, Abdullah ibn Mas'ud "
                             'entered the mosque in Kufa and found circles counting '
                             'pebbles while one leader directed them to say *takbir*, '
                             '*tahlil*, and *tasbih* a hundred times together. He rebuked '
                             'them, warning that they were either claiming better '
                             'guidance than the Prophet or opening a door to misguidance. '
                             'Even sincere intentions cannot validate a ritual that lacks '
                             'prophetic precedent.\n'
                             '\n'
                             'The safest path is to pair **quantity with quality** within '
                             'the Prophetic framework. Keep the tongue moist with '
                             '*unrestricted dhikr* (*dhikr mutlaq*) while driving or '
                             'working, and guard the timed adhkar with reflection. '
                             'Silent, personal remembrance preserves sincerity and keeps '
                             'worship free of performance. When dhikr is practiced this '
                             'way—free of invented forms and heedless speed—it steadily '
                             'weakens *ghaflah*, softens the heart, and keeps the '
                             "believer's daily life anchored in Allah's remembrance.",
                     ],
                 ],
        'text': [
                    'ٱلَّذِينَ ءَامَنُواْ وَتَطۡمَئِنُّ قُلُوبُهُم بِذِكۡرِ ٱللَّهِۗ '
                        'أَلَا بِذِكۡرِ ٱللَّهِ تَطۡمَئِنُّ ٱلۡقُلُوبُ',
                    'Those who have believed and whose hearts are assured by the '
                        'remembrance of Allah. Unquestionably, by the remembrance of '
                        'Allah hearts are assured',
                    '13:28',
                    "Notice the emphatic particle 'unquestionably' and how "
                        'heart-assurance is tied directly to remembering Allah, not to '
                        'escaping worldly responsibilities.',
                ],
        'hadith': [
                      'Two words are light on the tongue, heavy on the Scale, and '
                          'beloved to the Most Merciful: Subhan Allahi wa bihamdihi, '
                          "subhan Allahil-'azim.",
                      'Sahih al-Bukhari 6406; Sahih Muslim 2694',
                      'H — sahih',
                  ],
        'turn': "The Qur'an and Sunnah invite you to move dhikr from an occasional "
                    'emergency measure to the steady rhythm of your day. Instead of '
                    'waiting for a crisis or seeking dramatic spiritual highs, anchor '
                    'your mornings, evenings, prayers, and sleep in the exact words the '
                    'Prophet taught. Guard both consistency and presence of heart, '
                    'because hollow repetition without awareness misses the '
                    'transformation Allah promised.',
        'slip': 'Many people assume any group chanting is automatically virtuous if '
                    "the intention is good. Yet Abdullah ibn Mas'ud rebuked circles in "
                    "Kufa for counting pebbles in unison under a leader's cue, as "
                    'recorded in Sunan al-Darimi. Worship is tawqifi, meaning it requires '
                    'prophetic precedent. Sincerity cannot validate an invented rite.',
        'practice': 'This week, complete the thirty-three-fold tasbih, tahmid, and '
                        'takbir after every obligatory prayer, pausing to reflect on each '
                        "phrase's meaning.",
        'recap': [
                     'Dhikr anchors the heart against heedlessness and quiets worldly '
                         'anxiety.',
                     "The Qur'an pairs abundant remembrance with morning and "
                         'afternoon regularity.',
                     'Timed adhkar protect the believer after prayers, morning, '
                         'evening, and sleep.',
                     'Five core phrases express awe, gratitude, humility, monotheism, '
                         'and repentance.',
                     'Authentic dhikr pairs quality with quantity while avoiding '
                         'invented group rites.',
                 ],
        'check': [
                     [
                         'Why does heedlessness (ghaflah) cause inner restlessness '
                             'even when life is busy?',
                         'Heedlessness detaches the heart from Allah and ties its '
                             'security to shifting worldly things, whereas remembering '
                             'Allah restores stability and inner rest.',
                     ],
                     [
                         'What is the prophetic formula for dhikr immediately after '
                             'obligatory prayers?',
                         'Say astaghfirullah three times, then subhan Allah, '
                             'alhamdulillah, and Allahu akbar thirty-three times each, '
                             'completing the hundred with la ilaha illa Allah wahdahu la '
                             'sharika lah.',
                     ],
                     [
                         "Why did Abdullah ibn Mas'ud rebuke the pebble-counting "
                             'circles in Kufa?',
                         'Because their choreographed group dhikr lacked prophetic '
                             'precedent, and worship in Islam is tawqifi, meaning it '
                             'cannot be invented despite good intentions.',
                     ],
                 ],
        'key_terms': [
                         [
                             'Dhikr',
                             'Bringing Allah to mind with the heart and expressing '
                                 'that awareness on the tongue.',
                         ],
                         [
                             'Ghaflah',
                             'Heedlessness; the gradual drift into living daily life '
                                 'as if Allah were absent.',
                         ],
                         [
                             'Adhkar Muqayyadah',
                             'Timed remembrances tied to specific occasions such as '
                                 'morning, evening, prayer, and sleep.',
                         ],
                         [
                             'Dhikr Mutlaq',
                             'Unrestricted remembrance practiced at any time while '
                                 'walking, working, or resting.',
                         ],
                         [
                             'Tawqifi',
                             'Defined strictly by revelation and prophetic precedent '
                                 'rather than human invention.',
                         ],
                     ],
        'sources': [
                       {
                           'citation': "Qur'an 13:28",
                           'kind': 'quran',
                           'grade': 'quran',
                           'url': '',
                           'note': 'Establishes that hearts find rest in remembering '
                                       'Allah.',
                       },
                       {
                           'citation': "Qur'an 33:41-42",
                           'kind': 'quran',
                           'grade': 'quran',
                           'url': '',
                           'note': 'Commands abundant remembrance morning and '
                                       'afternoon.',
                       },
                       {
                           'citation': 'Sahih al-Bukhari 6406',
                           'kind': 'hadith',
                           'grade': 'sahih',
                           'url': '',
                           'note': 'Records the two phrases heavy on the Scale.',
                       },
                       {
                           'citation': 'Sunan al-Darimi 210',
                           'kind': 'hadith',
                           'grade': 'sahih',
                           'url': '',
                           'note': "Narrates Ibn Mas'ud rebuking choreographed group "
                                       'dhikr.',
                       },
                   ],
        'quiz': [
                    {
                        'text': "According to Surah al-Ra'd (13:28), what is the "
                                    'direct result of remembering Allah?',
                        'options': [
                                       'Hearts find rest and assurance',
                                       'Worldly wealth increases immediately',
                                       'All daily hardships disappear',
                                       'Obligatory prayers become optional',
                                   ],
                        'correct_index': 0,
                        'explanation': 'Surah 13:28 explicitly links dhikr to '
                                           'heart-assurance; it never promises instant '
                                           'wealth, removal of all trials, or exemption '
                                           'from prayer.',
                        'section': 'What Remembrance Means for the Heart',
                        'difficulty': 'easy',
                    },
                    {
                        'text': 'In Surah al-Ahzab (33:41-42), how are abundance and '
                                    'regularity paired in dhikr?',
                        'options': [
                                       'Remembering Allah only during Friday sermons',
                                       'Remembering Allah much and exalting Him '
                                           'morning and afternoon',
                                       'Reciting one phrase once a week',
                                       'Isolating oneself in a mosque for forty days',
                                   ],
                        'correct_index': 1,
                        'explanation': 'The verses command abundant remembrance and '
                                           'glorification morning and afternoon, rather '
                                           'than weekly-only worship or prolonged '
                                           'isolation.',
                        'section': "Qur'anic Commands and Prophetic Standards",
                        'difficulty': 'easy',
                    },
                    {
                        'text': "What does the phrase 'alhamdulillah' primarily "
                                    'express in the five core prophetic phrases?',
                        'options': [
                                       'Declaring Allah free of every imperfection',
                                       'Seeking forgiveness for past sins',
                                       "Expressing gratitude for Allah's blessings "
                                           'and wisdom',
                                       'Affirming that nothing is greater than Allah',
                                   ],
                        'correct_index': 2,
                        'explanation': 'Alhamdulillah expresses praise and gratitude; '
                                           'imperfection-free glory is subhan Allah, '
                                           'forgiveness is astaghfirullah, and greatness '
                                           'is Allahu akbar.',
                        'section': 'Daily Adhkar and Core Prophetic Phrases',
                        'difficulty': 'medium',
                    },
                    {
                        'text': 'Why is quantity alone insufficient if the heart is '
                                    'absent during dhikr?',
                        'options': [
                                       'Because Allah only accepts silent thoughts',
                                       'Because hollow repetition without awareness '
                                           'misses the transformation of dhikr',
                                       'Because counting phrases is forbidden in Islam',
                                       'Because only scholars can benefit from dhikr',
                                   ],
                        'correct_index': 1,
                        'explanation': 'Presence of heart gives dhikr its life; '
                                           'silent-only rules, bans on counting, and '
                                           'scholar-exclusivity are all false.',
                        'section': 'What Remembrance Means for the Heart',
                        'difficulty': 'medium',
                    },
                    {
                        'text': 'A local group invites you to sway in a circle and '
                                    'chant a rhythmic melody they invented. How should '
                                    'you respond?',
                        'options': [
                                       'Join them because any intention makes a '
                                           'ritual valid',
                                       'Decline the invented rite and stick to '
                                           'prophetic adhkar',
                                       'Lead the group with a louder beat',
                                       'Abandon all remembrance of Allah altogether',
                                   ],
                        'correct_index': 1,
                        'explanation': 'Worship is tawqifi, so invented group rites '
                                           'must be avoided without abandoning authentic '
                                           'prophetic remembrance.',
                        'section': 'Avoiding Invented Rites and Guarding Quality',
                        'difficulty': 'hard',
                    },
                    {
                        'text': 'Which classical collection records Abdullah ibn '
                                    "Mas'ud rebuking the pebble-counting dhikr circles in "
                                    'Kufa?',
                        'options': [
                                       'Sahih al-Bukhari',
                                       'Sahih Muslim',
                                       'Sunan Abi Dawud',
                                       'Sunan al-Darimi',
                                   ],
                        'correct_index': 3,
                        'explanation': 'The lesson cites Sunan al-Darimi for Ibn '
                                           "Mas'ud's rebuke in Kufa, not Bukhari, Muslim, "
                                           'or Abu Dawud.',
                        'section': 'Avoiding Invented Rites and Guarding Quality',
                        'difficulty': 'medium',
                    },
                ],
    },

    'Zakat: who pays': {
        'one_line': 'Zakat al-mal is a structured act of worship requiring honest '
                        'calculation, clear intention, and adherence to specific '
                        'thresholds.',
        'objectives': [
                          'Distinguish zakat al-mal from zakat al-fitr and voluntary '
                              'charity by their legal conditions.',
                          "Identify the Qur'anic verses that establish zakat on "
                              'currency, trade goods, and agricultural produce.',
                          'Calculate net zakatable wealth by applying the nisab, '
                              'hawl, and appropriate rates after deducting due debts.',
                          'Evaluate modern assets like shares and pensions alongside '
                              'common misconceptions about personal-use property.',
                      ],
        'hook': 'Every Ramadan, Bilal sets aside a modest sum for zakat al-fitr and '
                    'assumes his annual religious duty on wealth is complete. Meanwhile, '
                    'his savings account, gold coins, and business inventory sit '
                    'untouched by any calculation. Does a single seasonal levy fulfill '
                    'the third pillar of Islam?',
        'beats': [
                     [
                         'The Obligation of Zakat al-Mal',
                         'Zakat is the third pillar of Islam, an obligatory annual '
                             'act of worship that purifies both wealth and the soul of '
                             'greed. Unlike voluntary charity, **zakat al-mal** (zakat on '
                             'wealth) is a fixed right owed to the eligible poor and '
                             "other Qur'anic categories whenever a Muslim's assets cross "
                             'a specific threshold. It is distinct from **zakat '
                             'al-fitr**, which is a smaller, per-person food or cash levy '
                             "due at the end of Ramadan regardless of whether one's "
                             'savings reach the annual threshold.\n'
                             '\n'
                             'Not every Muslim pays zakat al-mal. To be liable, a person '
                             'must be free, sane, and possess net zakatable wealth equal '
                             'to or above the **nisab**, the minimum exemption threshold, '
                             'for one complete lunar year, known as the **hawl**. '
                             'Children and those whose wealth falls below the nisab are '
                             "exempt in the Hanafi view, whereas the Shafi'i, Maliki, and "
                             "Hanbali schools require guardians to pay on a child's "
                             'qualifying assets.\n'
                             '\n'
                             'Because zakat is an act of worship rather than a mere civil '
                             'tax, **intention** (*niyyah*) is essential. A payer must '
                             'intend the payment as obligatory zakat at the time of '
                             'setting the funds aside or distributing them. Paying '
                             'without that intention, such as giving a spontaneous gift '
                             'and later hoping it counts as zakat, leaves the obligation '
                             'unfulfilled. Honest self-assessment and timely calculation '
                             'are therefore a personal duty before God.',
                     ],
                     [
                         "Qur'anic Foundations for Giving Wealth",
                         "The Qur'an pairs zakat directly with daily prayer as a "
                             'defining mark of the believing community. In Surah '
                             'al-Baqarah (2:43), God commands, "Establish prayer, give '
                             'zakat, and bow with those who bow." Later, in Surah '
                             'al-Tawbah (9:103), the Prophet Muhammad is instructed, '
                             '"Take from their wealth a charity by which you purify them '
                             'and cause them to increase, and invoke blessings upon '
                             'them." This verse establishes that zakat is not merely a '
                             'personal favor to the poor, but a structured purification '
                             "of the giver's remaining wealth.\n"
                             '\n'
                             'Other verses specify what kinds of wealth are subject to '
                             "this duty. Surah al-An'am (6:141) mentions gardens and "
                             'crops, commanding believers to "give its due on the day of '
                             'its harvest," which grounds agricultural zakat. Surah '
                             'al-Baqarah (2:267) broadens the principle to earned income '
                             'and produce: "Spend from the good things which you have '
                             'earned and from that which We have produced for you from '
                             'the earth."\n'
                             '\n'
                             "The Qur'an also addresses how and when giving occurs. Surah "
                             'al-Baqarah (2:274) praises those who spend their wealth "by '
                             'night and by day, secretly and openly," promising them '
                             'reward with their Lord without fear or grief. Classical '
                             'jurists drew on these verses alongside prophetic practice '
                             'in Medina, where the Prophet sent collectors to tribes and '
                             'regions, to set exact rates, thresholds, and schedules.',
                     ],
                     [
                         'Zakatable Assets, Thresholds, and Rates',
                         'The standard rate on monetary wealth and trade goods is '
                             '**2.5 percent** once the **nisab** is held for a full lunar '
                             'year. The nisab is anchored in prophetic tradition to 85 '
                             'grams of gold or 595 grams of silver; scholars differ on '
                             'which standard to use today when silver is much cheaper '
                             'than gold. Cash in bank accounts, physical currency, gold '
                             'and silver bullion, and business inventory held for resale '
                             'are all summed together. From this total, immediate '
                             'short-term debts and due liabilities are deducted before '
                             'checking whether the net balance meets the nisab.\n'
                             '\n'
                             'Agricultural produce follows a different rule. Under Surah '
                             "al-An'am (6:141) and prophetic hadith, crops have no hawl "
                             'requirement; zakat is due at harvest once the yield reaches '
                             'five *wasqs* (roughly 653 kilograms). Crops watered by rain '
                             'or natural rivers carry a **10 percent** rate, while '
                             'artificially irrigated crops carry **5 percent** to account '
                             "for the farmer's labor and expense. Grazing livestock "
                             '(camels, cattle, and sheep) also have specific minimum herd '
                             'thresholds and graduated rates.\n'
                             '\n'
                             'Modern assets such as company shares and pensions depend on '
                             'scholarly opinion. Active trading shares are generally '
                             'zakatable at 2.5 percent of market value, whereas long-term '
                             "investment shares may be assessed on the company's "
                             'underlying zakatable assets. Similarly, accessible pension '
                             'funds are often zakatable annually, while locked '
                             'employer-controlled pensions are typically exempt until '
                             'withdrawal.',
                     ],
                     [
                         'Honest Calculation and Common Misconceptions',
                         'A common misconception is that zakat applies to everything '
                             'a person owns. In reality, personal-use items, such as a '
                             'primary residence, household furniture, and a family car, '
                             'are exempt. Only productive or surplus wealth held above '
                             'the nisab for a full lunar year is zakatable. Another '
                             'frequent error is confusing **zakat al-fitr** with **zakat '
                             'al-mal**. Paying the small Ramadan levy does not discharge '
                             'the annual 2.5 percent obligation on savings and '
                             'investments.\n'
                             '\n'
                             'Calculating zakat honestly is a matter of religious '
                             "integrity. Because no state authority audits most Muslims' "
                             'private accounts today, each payer must pick a consistent '
                             'lunar anniversary date, such as the first of Ramadan or '
                             'Muharram, and tally all cash, gold, and trade goods held on '
                             'that day. Hiding assets, inflating debts to drop below the '
                             'nisab, or delaying payment without valid excuse undermines '
                             "the purpose of purifying one's wealth.\n"
                             '\n'
                             'When a Muslim calculates accurately and pays on time, zakat '
                             'fosters both spiritual detachment and social solidarity. '
                             "Even if a person's wealth fluctuates during the year, most "
                             'Sunni schools, except the Hanafi school, require only that '
                             'the nisab be met at the start and end of the hawl, or '
                             'throughout it, depending on the school. Consulting a '
                             'knowledgeable scholar on complex assets such as shares or '
                             'pensions ensures the obligation is met with confidence.',
                     ],
                 ],
        'text': [
                    'خُذۡ مِنۡ أَمۡوَٰلِهِمۡ صَدَقَةٗ تُطَهِّرُهُمۡ وَتُزَكِّيهِم '
                        'بِهَا وَصَلِّ عَلَيۡهِمۡۖ إِنَّ صَلَوٰتَكَ سَكَنٞ لَّهُمۡۗ '
                        'وَٱللَّهُ سَمِيعٌ عَلِيمٌ',
                    'Take, [O, Muhammad], from their wealth a charity by which you '
                        "purify them and cause them increase, and invoke [Allah 's "
                        'blessings] upon them. Indeed, your invocations are reassurance '
                        'for them. And Allah is Hearing and Knowing',
                    '9:103',
                    "Notice that zakat is framed as a purification of the giver's "
                        'remaining wealth, not merely a financial transfer to the poor.',
                ],
        'hadith': [
                      'There is no zakat on less than five awsuq of dates, nor on '
                          'less than five awaq of silver, nor on less than five camels.',
                      'Sahih al-Bukhari, Book of Zakat, no. 1405',
                      'H — sahih',
                  ],
        'turn': 'Approach zakat not as an unwelcome tax, but as a deliberate act of '
                    'worship that begins with sincere intention. Set a fixed lunar '
                    'anniversary date, review your bank balances, gold, and trade '
                    'inventory honestly, and deduct only genuine short-term liabilities. '
                    'By fulfilling this right accurately and on time, you purify your '
                    "remaining wealth and uphold the Qur'anic bond of care within the "
                    'community.',
        'slip': 'Many Muslims assume that paying zakat al-fitr at the end of Ramadan '
                    'covers their annual obligation, or that personal homes and cars are '
                    'zakatable. In reality, zakat al-fitr is a separate per-person levy, '
                    'whereas zakat al-mal applies only to surplus, productive wealth held '
                    'above the nisab for a full lunar year, as established in prophetic '
                    'practice.',
        'practice': 'Choose a consistent lunar date this week, list your cash, gold, '
                        'silver, and trade inventory, subtract immediate due debts, and '
                        'record whether your net balance meets the nisab.',
        'recap': [
                     'Zakat al-mal is an obligatory annual worship distinct from '
                         'zakat al-fitr.',
                     'Liability requires sanity, freedom, intention, and net wealth '
                         'above the nisab.',
                     "The Qur'an pairs zakat with prayer and grounds agricultural and "
                         'earned-wealth duties.',
                     'Monetary wealth and trade goods carry 2.5 percent; crops carry '
                         '10 or 5 percent.',
                     'Honest self-assessment excludes personal-use items and avoids '
                         'inflating debts.',
                 ],
        'check': [
                     [
                         'Why is intention (niyyah) required when paying zakat al-mal?',
                         'Zakat is an act of worship rather than a civil tax, so the '
                             'payer must intend it as obligatory zakat when setting aside '
                             'or distributing funds.',
                     ],
                     [
                         'How does agricultural zakat differ from zakat on cash and '
                             'trade goods?',
                         'Crops have no lunar-year requirement and are due at harvest '
                             'once reaching five wasqs, taxed at 10 percent if rain-fed '
                             'or 5 percent if artificially irrigated.',
                     ],
                     [
                         'Which personal assets are exempt from zakat al-mal?',
                         'Personal-use items such as a primary residence, household '
                             'furniture, and a family car are exempt because zakat '
                             'applies only to productive or surplus wealth.',
                     ],
                 ],
        'key_terms': [
                         [
                             'Zakat al-mal',
                             'The obligatory annual charity due on qualifying surplus '
                                 'wealth held above the nisab for a lunar year.',
                         ],
                         [
                             'Zakat al-fitr',
                             'A smaller per-person food or cash levy due at the end '
                                 'of Ramadan regardless of annual savings.',
                         ],
                         [
                             'Nisab',
                             'The minimum exemption threshold of net zakatable '
                                 'wealth, anchored to 85 grams of gold or 595 grams of '
                                 'silver.',
                         ],
                         [
                             'Hawl',
                             'One complete lunar year during which qualifying wealth '
                                 'must be held before zakat becomes due.',
                         ],
                         [
                             'Niyyah',
                             'The conscious intention required at the time of setting '
                                 'aside or distributing zakat to fulfill the worship '
                                 'obligation.',
                         ],
                     ],
        'sources': [
                       {
                           'citation': "Qur'an 2:43, 9:103, 6:141, 2:267, 2:274",
                           'kind': 'quran',
                           'grade': 'quran',
                           'url': '',
                           'note': "Establishes zakat's obligation, purification, and "
                                       'scope across wealth and crops.',
                       },
                       {
                           'citation': 'Sahih al-Bukhari, Book of Zakat, no. 1405',
                           'kind': 'hadith',
                           'grade': 'sahih',
                           'url': '',
                           'note': 'Sets minimum nisab thresholds for crops, silver, '
                                       'and livestock.',
                       },
                       {
                           'citation': 'Al-Qaradawi, Fiqh al-Zakah',
                           'kind': 'book',
                           'grade': 'scholarly',
                           'url': '',
                           'note': 'Applies classical zakat principles to modern '
                                       'shares and pensions.',
                       },
                   ],
        'quiz': [
                    {
                        'text': 'What is the standard annual zakat rate on cash, '
                                    'gold, silver, and trade inventory?',
                        'options': [
                                       '2.5 percent',
                                       '5 percent',
                                       '10 percent',
                                       '20 percent',
                                   ],
                        'correct_index': 0,
                        'explanation': 'Monetary wealth and trade goods carry a 2.5 '
                                           'percent rate; 5 and 10 percent apply to '
                                           'irrigated and rain-fed crops.',
                        'section': 'Zakatable Assets, Thresholds, and Rates',
                        'difficulty': 'easy',
                    },
                    {
                        'text': 'Which verse commands believers to give the due of '
                                    'their crops on the day of harvest?',
                        'options': [
                                       'Surah al-Baqarah (2:43)',
                                       "Surah al-An'am (6:141)",
                                       'Surah al-Tawbah (9:103)',
                                       'Surah al-Baqarah (2:274)',
                                   ],
                        'correct_index': 1,
                        'explanation': "Surah al-An'am 6:141 grounds agricultural "
                                           'zakat at harvest; the other verses address '
                                           'prayer, purification, and general spending.',
                        'section': "Qur'anic Foundations for Giving Wealth",
                        'difficulty': 'medium',
                    },
                    {
                        'text': 'Why does a spontaneous gift given to a poor relative '
                                    'not count retroactively as zakat al-mal?',
                        'options': [
                                       'Relatives can never receive zakat funds',
                                       'Zakat can only be paid through a state '
                                           'collector',
                                       'Zakat requires niyyah (intention) at the time '
                                           'of payment',
                                       'Gifts are only valid if given during Ramadan',
                                   ],
                        'correct_index': 2,
                        'explanation': 'Because zakat is an act of worship, intention '
                                           'is required when setting aside or giving '
                                           'funds; retroactive intention is invalid.',
                        'section': 'The Obligation of Zakat al-Mal',
                        'difficulty': 'medium',
                    },
                    {
                        'text': 'A farmer harvests 800 kilograms of wheat watered '
                                    'exclusively by rainfall. Which zakat rule applies?',
                        'options': [
                                       '2.5 percent after holding the wheat for one '
                                           'lunar year',
                                       '5 percent due at harvest because it exceeds '
                                           'five wasqs',
                                       'No zakat is due because wheat is a personal '
                                           'food item',
                                       '10 percent due at harvest with no lunar-year '
                                           'requirement',
                                   ],
                        'correct_index': 3,
                        'explanation': 'Rain-fed crops exceeding five wasqs (about '
                                           '653 kg) carry 10 percent at harvest with no '
                                           'hawl; 5 percent is for irrigated crops.',
                        'section': 'Zakatable Assets, Thresholds, and Rates',
                        'difficulty': 'hard',
                    },
                    {
                        'text': 'Which of the following is exempt from annual zakat '
                                    'al-mal calculation?',
                        'options': [
                                       'A primary family residence and household '
                                           'furniture',
                                       'Gold bullion stored in a home safe',
                                       'Business inventory held for retail sale',
                                       'Accessible cash savings in a bank account',
                                   ],
                        'correct_index': 0,
                        'explanation': 'Personal-use items like a primary home and '
                                           'furniture are exempt, whereas bullion, '
                                           'inventory, and cash savings are zakatable.',
                        'section': 'Honest Calculation and Common Misconceptions',
                        'difficulty': 'easy',
                    },
                    {
                        'text': 'In Surah al-Tawbah (9:103), what primary purpose of '
                                    'zakat is highlighted?',
                        'options': [
                                       'Replacing all voluntary charity in the '
                                           'community',
                                       "Purifying the giver's wealth and causing it "
                                           'to increase',
                                       'Funding state infrastructure and public roads',
                                       'Exempting merchants from paying agricultural '
                                           'levies',
                                   ],
                        'correct_index': 1,
                        'explanation': 'Surah 9:103 explicitly states that zakat '
                                           'purifies the givers and increases their '
                                           'wealth, rather than replacing charity or '
                                           'funding roads.',
                        'section': "Qur'anic Foundations for Giving Wealth",
                        'difficulty': 'medium',
                    },
                ],
    },

    'Zakat: who receives': {
        'one_line': 'The eight Qur’anic categories of zakat recipients, how far '
                        'distribution must follow them, and how to give with justice and '
                        'dignity.',
        'objectives': [
                          'List the eight asnaf of Qur’an 9:60 and explain each term.',
                          'Compare the schools on whether every category must receive '
                              'a share.',
                          'Distinguish fuqara’ from masakin and apply the categories '
                              'to modern cases.',
                          'Explain why zakat must transfer ownership and protect the '
                              'recipient’s dignity.',
                      ],
        'hook': 'A mosque committee in Lagos collects zakat for the year and sits '
                    'down to divide it. One member wants everything to go to the poor; '
                    'another wants half spent on the new school block. Both quote the '
                    'same verse, 9:60, and neither has read its list closely. The verse '
                    'names eight categories, not one, and the order of the list is itself '
                    'a lesson in priorities.',
        'beats': [
                     [
                         'The eight categories of 9:60',
                         'The verse that defines zakat recipients is one long '
                             'sentence: “Zakat expenditures are only for the poor and for '
                             'the needy and for those employed to collect [zakat] and for '
                             'bringing hearts together and for freeing captives and for '
                             'those in debt and for the cause of Allah and for the '
                             'stranded traveller — an obligation from Allah” (9:60). The '
                             'opening Arabic *innama* is a restriction: zakat is not '
                             'general charity to be spent on anything respectable.\n'
                             '\n'
                             'The eight *asnaf* are **al-fuqara’** (the poor), '
                             '**al-masakin** (the needy), **al-‘amilun ‘alayha** (those '
                             'appointed to collect and administer it), **al-mu’allafa '
                             'qulubuhum** (those whose hearts are to be reconciled), **fi '
                             'al-riqab** (freeing those in bondage), **al-gharimun** '
                             '(debtors), **fi sabil Allah** (in the path of Allah), and '
                             '**ibn al-sabil** (the traveller stranded far from home). '
                             'The list moves outward from immediate personal need to the '
                             'wider needs of a community, ensuring both individual '
                             'survival and social stability.\n'
                             '\n'
                             'Qur’an 2:177, 4:36, and 2:273 fill in the moral picture. '
                             'Righteousness in 2:177 includes giving wealth, despite '
                             'loving it, to relatives, orphans, the needy, the traveller, '
                             'and those who ask. Similarly, 4:36 commands kindness to '
                             'parents, kin, orphans, the needy, neighbours, and the '
                             'wayfarer, while 2:273 highlights the poor who are too '
                             'dignified to beg. The eight categories are not decorative '
                             'labels for the Qur’an to admire; they are binding spending '
                             'instructions.',
                     ],
                     [
                         'Must every category receive a share?',
                         'Read 9:60 carefully and a practical question follows '
                             'immediately: must a zakat fund be split eight ways? The '
                             'legal schools give different answers, and each is an '
                             'attempt to honour the text.\n'
                             '\n'
                             'The Shafi‘i school reads *innama* strictly: if all eight '
                             'categories are present in a community, all eight must '
                             'receive a share, though the collector may keep a portion '
                             'for an *‘amil* and the remainder must cover the others. The '
                             'Hanafi school reads the list as a menu: zakat is valid if '
                             'the whole amount goes to a single eligible category, for '
                             'example the poor. The Maliki and Hanbali schools hold '
                             'positions between these; Hanbali jurists generally allow '
                             'restricting zakat to one category when need or benefit '
                             'requires it.\n'
                             '\n'
                             'Two principles command broad agreement. First, the poor and '
                             'needy have the strongest claim: the Prophet ﷺ told Mu‘adh '
                             'in Yemen to take zakat “from the rich among them and return '
                             'it to the poor among them” (Sahih al-Bukhari 1395). Second, '
                             'zakat is a transfer of ownership (*tamlik*). The recipient '
                             'must actually own the money or benefit, which is why most '
                             'classical jurists excluded mosque construction and general '
                             'institutional funds from zakat. Some contemporary scholars, '
                             'reading *fi sabil Allah* broadly, allow zakat for clinics, '
                             'schools, and water projects. That is a real scholarly '
                             'debate, not a settled licence.',
                     ],
                     [
                         'Who is genuinely poor and needy?',
                         'The first two categories are the heart of the verse, and '
                             'they are not the same word. *Fuqara’* is commonly '
                             'understood as those with nothing or almost nothing; '
                             '*masakin* as those with some income or shelter who still '
                             'cannot meet basic needs. Some scholars reverse the '
                             'definitions, and the practical test matters more than the '
                             'label: does this person have enough for food, shelter, '
                             'medicine, and dependants without humiliation?\n'
                             '\n'
                             'Qur’an 2:273 describes the dignified poor: “You will '
                             'recognise them by their mark; they do not ask people '
                             'persistently.” A person in presentable clothes may be '
                             'eligible; a man who begs at the roadside may not be. Zakat '
                             'committees therefore ask questions, accept trustworthy '
                             'testimony, and keep information confidential. That is not '
                             'suspicion; it is stewardship of money that belongs to the '
                             'poor. Jurists also note that zakat cannot be given to one’s '
                             'own parents or children, because supporting them is already '
                             'a direct family obligation.\n'
                             '\n'
                             'Modern cases fit the old names. A student from a poor '
                             'family may be a *miskin*; a refugee without papers is an '
                             '*ibn al-sabil*; a family crushed by hospital bills are '
                             '*gharimun*, debtors. A man who borrowed recklessly for '
                             'luxury is treated differently by many jurists. The '
                             'categories are portable; the honesty is not optional.',
                     ],
                     [
                         'Giving without humiliating',
                         'Zakat has two vulnerabilities: the money can go to the '
                             'wrong hand, and the right hand can be made to feel small. '
                             'The Qur’an insists on dignity: “Kind words and forgiveness '
                             'are better than charity followed by injury” (2:263). A '
                             'recipient should not be paraded on a stage, photographed '
                             'holding an envelope, or made to repeat his poverty before '
                             'an audience. In public zakat distribution, committees do '
                             'well to ask how a widow or a man who lost his job will walk '
                             'out of the hall.\n'
                             '\n'
                             'The *mu’allafatu qulubuhum* category reminds us that zakat '
                             'builds community, not only relief. Classical jurists '
                             'debated whether it covers non-Muslims whose hearts are '
                             'softened toward Islam or weak Muslims whose faith needs '
                             'strengthening; both readings have support. Whether the '
                             'category has lapsed in a given society is a legitimate '
                             'scholarly question, not an embarrassment.\n'
                             '\n'
                             'The verse ends “Allah is Knowing and Wise.” It does not say '
                             'that Allah approves whatever a committee decides. A payer '
                             'who ignores the categories and a collector who uses the '
                             'verse to reward allies have failed the same test. Proper '
                             'distribution protects both the giver’s obligation and the '
                             'recipient’s honour, keeping zakat an act of worship rather '
                             'than a tool of favouritism.',
                     ],
                 ],
        'text': [
                    '۞إِنَّمَا ٱلصَّدَقَٰتُ لِلۡفُقَرَآءِ وَٱلۡمَسَٰكِينِ '
                        'وَٱلۡعَٰمِلِينَ عَلَيۡهَا وَٱلۡمُؤَلَّفَةِ قُلُوبُهُمۡ وَفِي '
                        'ٱلرِّقَابِ وَٱلۡغَٰرِمِينَ وَفِي سَبِيلِ ٱللَّهِ وَٱبۡنِ '
                        'ٱلسَّبِيلِۖ فَرِيضَةٗ مِّنَ ٱللَّهِۗ وَٱللَّهُ عَلِيمٌ حَكِيمٞ',
                    'Zakah expenditures are only for the poor and for the needy and '
                        'for those employed to collect [zakah] and for bringing hearts '
                        'together [for Islam] and for freeing captives [or slaves] and '
                        'for those in debt and for the cause of Allah and for the '
                        '[stranded] traveler - an obligation [imposed] by Allah. And '
                        'Allah is Knowing and Wise',
                    '9:60',
                    'Notice the closing words: the list is called a *faridah*, an '
                        'obligation from Allah, not a suggestion. The eight recipients '
                        'are named in one breath, which is why jurists argue over whether '
                        'all must receive a share.',
                ],
        'hadith': [
                      'Take zakat from the rich among them and return it to the poor '
                          'among them.',
                      'Sahih al-Bukhari 1395, Book of Zakat (the instructions of the '
                          'Prophet ﷺ to Mu‘adh ibn Jabal before he was sent to Yemen)',
                      'H — sahih',
                  ],
        'turn': 'Look at a zakat appeal you have seen recently — a mosque notice, a '
                    'WhatsApp broadcast or a charity poster. Check it against the eight '
                    'categories of 9:60: which category is being served, who verifies the '
                    'recipients, and how is the dignity of a person receiving help '
                    'protected? If the appeal treats zakat as an all-purpose fund, write '
                    'a short, respectful note to the organiser asking how the money is '
                    'classified. Knowing the verse turns a donor into a guardian of the '
                    'poor’s right.',
        'slip': '**“Zakat must be split into eight equal parts.”** The verse lists '
                    'eight categories; it does not prescribe eight equal shares. The '
                    'Shafi‘i school requires every available category to receive '
                    'something, but not in equal amounts, while the Hanafi school allows '
                    'the whole sum to go to one category. What the verse forbids is '
                    'spending zakat outside the list, not honouring only some of the '
                    'recipients.',
        'practice': 'This week, pick one eligible person or family you already know — '
                        'not a stranger chosen for convenience — and give a small sadaqah '
                        'from your own hand without announcing it. Then write down which '
                        'of the eight categories they fit, and what you would need to '
                        'check before giving them zakat rather than sadaqah.',
        'recap': [
                     'Qur’an 9:60 restricts zakat to eight categories of recipient.',
                     'Shafi‘is require every available category to receive; Hanafis '
                         'allow one.',
                     'Zakat transfers ownership, which is why mosque building is '
                         'disputed.',
                     'The poor and needy come first, and verification must protect '
                         'dignity.',
                     'The verse closes by naming Allah as Knowing and Wise.',
                 ],
        'check': [
                     [
                         'Name the eight categories of Qur’an 9:60 in order.',
                         'The poor, the needy, those employed to collect it, those '
                             'whose hearts are reconciled, those in bondage, debtors, in '
                             'the path of Allah, and the stranded traveller.',
                     ],
                     [
                         'Why do most classical jurists refuse to spend zakat on '
                             'building a mosque?',
                         'Because zakat requires tamlik, a transfer of ownership to '
                             'an eligible recipient, and a mosque is a public structure '
                             'rather than an owned recipient; a minority allows '
                             'broadening “in the path of Allah” to public welfare.',
                     ],
                     [
                         'A well-off student from a wealthy family asks for zakat to '
                             'buy a laptop. How should a committee reason?',
                         'Eligibility depends on need, not on student status alone. '
                             'If the family can cover the laptop, the student is not '
                             'among the poor or needy; a scholarship or sadaqah would be '
                             'the better route.',
                     ],
                 ],
        'key_terms': [
                         [
                             'Zakat',
                             'The obligatory annual payment of a fixed share of '
                                 'qualifying wealth to the categories named in 9:60.',
                         ],
                         [
                             'Asnaf',
                             'The eight categories of zakat recipients listed in '
                                 'Qur’an 9:60.',
                         ],
                         [
                             'Fuqara’',
                             'The poor; those with little or nothing, named first in '
                                 'the verse.',
                         ],
                         [
                             'Masakin',
                             'The needy; those with some means who still cannot meet '
                                 'basic needs.',
                         ],
                         [
                             'Tamlik',
                             'The transfer of ownership that makes a recipient a true '
                                 'owner of zakat funds.',
                         ],
                         [
                             'Ibn al-sabil',
                             'The traveller who is stranded away from home and needs '
                                 'help to continue.',
                         ],
                     ],
        'sources': [
                       {
                           'citation': 'Qur’an 9:60',
                           'kind': 'quran',
                           'grade': 'quran',
                           'url': '',
                           'note': 'The eight categories of zakat recipients.',
                       },
                       {
                           'citation': 'Qur’an 2:177',
                           'kind': 'quran',
                           'grade': 'quran',
                           'url': '',
                           'note': 'The righteous give to relatives, orphans, the '
                                       'needy and travellers.',
                       },
                       {
                           'citation': 'Qur’an 2:273',
                           'kind': 'quran',
                           'grade': 'quran',
                           'url': '',
                           'note': 'The dignified poor who do not beg persistently.',
                       },
                       {
                           'citation': 'Sahih al-Bukhari 1395',
                           'kind': 'hadith',
                           'grade': 'sahih',
                           'url': '',
                           'note': 'Zakat is taken from the rich and returned to the '
                                       'poor.',
                       },
                       {
                           'citation': 'Ibn Qudamah, al-Mughni, Book of Zakat',
                           'kind': 'book',
                           'grade': 'scholarly',
                           'url': '',
                           'note': 'Classical Hanbali discussion of distribution '
                                       'among the asnaf.',
                       },
                   ],
        'quiz': [
                    {
                        'text': 'Which group is named first in Qur’an 9:60?',
                        'options': [
                                       'Those employed to collect zakat',
                                       'The poor',
                                       'Debtors',
                                       'The stranded traveller',
                                   ],
                        'correct_index': 1,
                        'explanation': 'The verse opens with the poor (fuqara’) and '
                                           'then the needy (masakin), placing the most '
                                           'direct need first.',
                        'section': 'The eight categories of 9:60',
                        'difficulty': 'easy',
                    },
                    {
                        'text': 'What does tamlik require in zakat distribution?',
                        'options': [
                                       'That every category receives an equal share',
                                       'That the donor chooses a mosque project',
                                       'That the recipient actually owns the money or '
                                           'benefit',
                                       'That the state collects the zakat',
                                   ],
                        'correct_index': 2,
                        'explanation': 'Tamlik is the transfer of ownership to an '
                                           'eligible recipient; this is why most '
                                           'classical jurists excluded mosque '
                                           'construction from zakat.',
                        'section': 'Must every category receive a share?',
                        'difficulty': 'medium',
                    },
                    {
                        'text': 'Which school reads 9:60 as allowing the whole zakat '
                                    'to be given to a single eligible category?',
                        'options': [
                                       'The Hanafi school',
                                       'The Shafi‘i school',
                                       'All four schools equally',
                                       'None of the schools',
                                   ],
                        'correct_index': 0,
                        'explanation': 'The Hanafi school treats the eight categories '
                                           'as eligible options, so one category can '
                                           'receive the whole sum; the Shafi‘i school '
                                           'requires each available category to receive.',
                        'section': 'Must every category receive a share?',
                        'difficulty': 'medium',
                    },
                    {
                        'text': 'Why does Qur’an 2:273 matter when verifying who is '
                                    'poor?',
                        'options': [
                                       'It fixes the amount of zakat at one-fortieth',
                                       'It says the poor should be recognised by '
                                           'their dignity, not by persistent begging',
                                       'It forbids giving to relatives',
                                       'It limits zakat to Ramadan',
                                   ],
                        'correct_index': 1,
                        'explanation': 'The verse describes the poor who do not beg '
                                           'persistently, warning against judging '
                                           'eligibility by appearance or by who asks '
                                           'loudly.',
                        'section': 'Who is genuinely poor and needy?',
                        'difficulty': 'medium',
                    },
                    {
                        'text': 'A committee wants to publish photos of widows '
                                    'receiving zakat envelopes to reassure donors. What '
                                    'is the strongest objection?',
                        'options': [
                                       'Photos are forbidden in every circumstance',
                                       'Donors do not like to see photographs',
                                       'Publicising recipients can injure the dignity '
                                           'the Qur’an protects after giving',
                                       'Widows are not eligible for zakat',
                                   ],
                        'correct_index': 2,
                        'explanation': 'Qur’an 2:263 prefers kind words and '
                                           'forgiveness to charity followed by injury; '
                                           'confidentiality protects the recipient’s '
                                           'dignity.',
                        'section': 'Giving without humiliating',
                        'difficulty': 'hard',
                    },
                    {
                        'text': 'A leaflet says: “The verse of zakat commands eight '
                                    'equal portions.” Which criticism is most accurate?',
                        'options': [
                                       'Qur’an 9:60 lists eight categories but never '
                                           'mandates equal portions',
                                       'The verse lists seven categories, not eight',
                                       'The verse only applies to livestock',
                                       'The verse says zakat belongs to the mosque',
                                   ],
                        'correct_index': 0,
                        'explanation': 'The text enumerates recipients. The question '
                                           'of whether all must receive, and in what '
                                           'amount, is a juristic discussion, not an '
                                           '“equal shares” rule.',
                        'section': 'Must every category receive a share?',
                        'difficulty': 'medium',
                    },
                ],
    },

    'Sadaqah': {
        'one_line': 'Voluntary giving wider than zakat: its Qur’anic imagery, its '
                        'manners, the deeds that count and the ongoing charity that '
                        'outlives the giver.',
        'objectives': [
                          'Distinguish sadaqah from zakat and give examples of '
                              'non-financial sadaqah.',
                          'Explain the Qur’anic conditions that protect charity from '
                              'being wasted.',
                          'Describe sadaqah jariyya and the three deeds that remain '
                              'after death.',
                          'Plan one realistic act of voluntary giving for the coming '
                              'week.',
                      ],
        'hook': 'A woman in Kano has paid her zakat through the mosque for years. '
                    'Then she reads 2:261 — one grain becoming seven ears, each ear a '
                    'hundred grains — and realises the verse is not about zakat at all. '
                    'It speaks of the freewill giving that no auditor checks and no '
                    'committee announces. What she does with the space between obligation '
                    'and love is the subject of this lesson.',
        'beats': [
                     [
                         'Wider than zakat',
                         'The root *s-d-q* carries the sense of truthfulness: '
                             '*sadaqah* is giving that proves the giver’s sincerity. '
                             'Zakat is the fixed obligation assessed on wealth; sadaqah '
                             'is every voluntary gift of money, food, time, or skill. The '
                             'Qur’an uses the word for both: “Take from their wealth a '
                             'charity by which you purify them” (9:103) refers to zakat, '
                             'while “charity is only for the poor” in 2:271 speaks of '
                             'voluntary giving. Qur’an 64:16 urges believers to spend as '
                             'much as they are able, noting that those guarded against '
                             'their own greed are the truly successful.\n'
                             '\n'
                             'The Prophet ﷺ widened the field until it touched ordinary '
                             'speech and daily courtesy. “Every good deed is charity” '
                             '(Sahih al-Bukhari 6021). He counted removing a harmful '
                             'object from the road, visiting the sick, guiding a '
                             'traveller, and meeting others with a cheerful face or a '
                             'believer’s smile among the forms of charity. A person with '
                             'no money can still give generously: teaching a child to '
                             'read, listening to a lonely neighbour, sharing a practical '
                             'skill, or praying for someone in private.\n'
                             '\n'
                             'This breadth is not a reason to neglect zakat. Obligation '
                             'and supererogation are different rooms in the same house. '
                             'Zakat is the floor that must be paid; sadaqah is the extra '
                             'light a person chooses to add.',
                     ],
                     [
                         'The seed and its conditions',
                         'Qur’an 2:261-274 is the longest sustained passage on '
                             'voluntary giving in the Qur’an. It begins with a seed: “The '
                             'example of those who spend their wealth in the way of Allah '
                             'is like a grain that grows seven ears; in every ear are a '
                             'hundred grains” (2:261). The image is agricultural because '
                             'generosity is growth, not loss. Elsewhere, the Qur’an '
                             'promises that charitable men and women who lend Allah a '
                             'goodly loan will have it multiplied for them with a noble '
                             'reward (57:18).\n'
                             '\n'
                             'The passage then removes the conditions that spoil the '
                             'harvest. A gift followed by boasting, reminding the '
                             'recipient, or causing them harm is like a rock with soil on '
                             'top: rain washes it bare (2:264). Giving merely to be seen '
                             'by others earns a worldly audience, not a reward with Allah '
                             '(2:264). Quiet giving is praised: “If you conceal the '
                             'charity and give it to the poor, that is better for you” '
                             '(2:271). Those who give by night and day, secretly and '
                             'openly, are promised a reward without fear or grief '
                             '(2:274).\n'
                             '\n'
                             'Publicity is not always forbidden, since organised appeals '
                             'need visible collection. The point is that the giver’s '
                             'heart must not charge the recipient a fee in humiliation. '
                             'Money given with a lecture is money lost at the gate.',
                     ],
                     [
                         'Giving what you love, and giving breathing space',
                         'Two verses raise the standard from surplus to sacrifice. '
                             '“You will never attain righteousness until you spend from '
                             'what you love” (3:92). Most people give away the shirt they '
                             'no longer wear or the food about to spoil. The verse asks '
                             'what you would keep for yourself. It does not require '
                             'giving away everything you own, but it does ask whether '
                             'your giving costs you anything you actually value.\n'
                             '\n'
                             'The second standard concerns the quality of the gift. “O '
                             'you who have believed, spend from the good things you have '
                             'earned and from what We bring forth for you from the earth, '
                             'and do not intend to spend only the bad of it” (2:267). A '
                             'cracked bowl does not become a worthy gift simply because '
                             'the poor cannot complain. Give what you yourself would '
                             'gladly accept.\n'
                             '\n'
                             'Sadaqah also takes a non-cash form in the law of debt: “If '
                             'the debtor is in hardship, grant him respite until it is '
                             'easier, and that you forgive the debt is better for you” '
                             '(2:280). A landlord who waits a month for rent, an employer '
                             'who advances wages, or a lender who writes off a small loan '
                             'all perform sadaqah in the register of Allah, often heavier '
                             'on the scale than a cheque.',
                     ],
                     [
                         'Ongoing charity and modern forms',
                         'The Prophet ﷺ told his companions that when a person dies, '
                             'their deeds end “except three: an ongoing charity, '
                             'beneficial knowledge, or a righteous child who prays for '
                             'him” (Sahih Muslim 1631). Scholars call the first *sadaqah '
                             'jariyya*, a charity whose benefit keeps flowing: a well, a '
                             'tree whose fruit is eaten, a Qur’an donated to a mosque, a '
                             'classroom, a clinic, or a skill passed on to an apprentice.\n'
                             '\n'
                             'The word *jariyya* means running, and it corrects the '
                             'ambition to give only dramatic, one-off gifts. A monthly '
                             'transfer of a modest amount to a reliable orphan fund may '
                             'shape a life more than a large one-time gesture. In modern '
                             'life, ongoing charity takes many shapes: direct giving to '
                             'families in need, a standing order, a charitable trust or '
                             'waqf, a scholarship, a blood donor’s habit, or a library in '
                             'a village school. Sharing professional skills—tutoring, '
                             'legal aid, or mentoring—extends the same principle. The '
                             'internet multiplies these possibilities, from paying a '
                             'child’s school fees to funding a borehole.\n'
                             '\n'
                             'Two cautions belong here. First, verify before you share, '
                             'because online compassion is easily exploited. Second, '
                             'remember that closest relatives have a prior claim: the '
                             'Prophet ﷺ taught that charity to a poor person is charity, '
                             'while to a relative it is both charity and kinship '
                             '(reported in Jami‘ al-Tirmidhi, Book of Zakat, graded hasan '
                             'by some scholars).',
                     ],
                 ],
        'text': [
                    'مَّثَلُ ٱلَّذِينَ يُنفِقُونَ أَمۡوَٰلَهُمۡ فِي سَبِيلِ ٱللَّهِ '
                        'كَمَثَلِ حَبَّةٍ أَنۢبَتَتۡ سَبۡعَ سَنَابِلَ فِي كُلِّ '
                        'سُنۢبُلَةٖ مِّاْئَةُ حَبَّةٖۗ وَٱللَّهُ يُضَٰعِفُ لِمَن '
                        'يَشَآءُۚ وَٱللَّهُ وَٰسِعٌ عَلِيمٌ',
                    'The example of those who spend their wealth in the way of Allah '
                        'is like a seed [of grain] which grows seven spikes; in each '
                        'spike is a hundred grains. And Allah multiplies [His reward] for '
                        'whom He wills. And Allah is all-Encompassing and Knowing',
                    '2:261',
                    'The verse uses the language of harvest for money spent in '
                        "Allah's way. Notice the closing names: *wasi'* "
                        "(all-encompassing) and '*alim* (knowing) — no gift is too small "
                        'for Him to know, and none is multiplied except by His measure.',
                ],
        'hadith': [
                      'When a person dies, his deeds come to an end except three: an '
                          'ongoing charity, beneficial knowledge, or a righteous child '
                          'who prays for him.',
                      'Sahih Muslim 1631, Book of Wills (Kitab al-Wasiyyah)',
                      'H — sahih',
                  ],
        'turn': 'Take one thing you value that you have been meaning to give away and '
                    'give it this month, silently. Then decide on one *sadaqah jariyya* '
                    'that does not depend on your mood: a small monthly amount to a '
                    'school, orphan fund or clinic you have checked, or a skill you will '
                    'teach someone for free. The Qur’an’s picture is a seed, not a '
                    'bonfire: the point is not how spectacular your giving looks but '
                    'whether it keeps growing after the moment has passed.',
        'slip': '**“Sadaqah is only money, and only for the rich.”** The Prophet ﷺ '
                    'defined charity far more broadly: every good deed is sadaqah (Sahih '
                    'al-Bukhari 6021), and he listed a smile, removing harm from the road '
                    'and visiting the sick. A person with time and skill is not poor in '
                    'the currency of giving. What the poor person lacks is money, not the '
                    'capacity to please Allah.',
        'practice': 'Choose one act of non-financial sadaqah every day for the next '
                        'seven days — help an elderly neighbour, remove litter from a '
                        'shared street, message someone who is grieving, or teach a child '
                        'a verse — and keep a single line on how it felt. On the seventh '
                        'day, add one small hidden gift of money to a person who will '
                        'never know it came from you.',
        'recap': [
                     'Sadaqah is voluntary giving; zakat is the obligatory assessment.',
                     'Every good deed can be sadaqah, including time, skills and a '
                         'smile.',
                     'Reminding the recipient or injuring him cancels the gift’s '
                         'reward.',
                     'Give from what you love and from good quality, not only surplus '
                         'junk.',
                     'Sadaqah jariyya continues after death alongside knowledge and '
                         'prayer.',
                 ],
        'check': [
                     [
                         'What is the difference between zakat and sadaqah?',
                         'Zakat is the fixed obligatory payment on qualifying wealth '
                             'with set recipients; sadaqah is voluntary and can be money, '
                             'time, skill or a good deed.',
                     ],
                     [
                         'Why does Qur’an 2:264 compare charity followed by boasting '
                             'to a rock with soil on it?',
                         'Because the rain washes the soil away and leaves the rock '
                             'bare: boasting and injury erase the reward of the gift, '
                             'just as water removes thin soil.',
                     ],
                     [
                         'Give two examples of sadaqah jariyya in a modern city.',
                         'A monthly standing order to a verified orphan school; '
                             'donating a water filter to a hospital; sponsoring a '
                             'teacher’s salary; planting fruit trees on a public road.',
                     ],
                 ],
        'key_terms': [
                         [
                             'Sadaqah',
                             'Voluntary charity, broader than zakat and including '
                                 'non-financial good deeds.',
                         ],
                         [
                             'Sadaqah jariyya',
                             'An ongoing charity whose benefit continues after the '
                                 'giver’s death.',
                         ],
                         [
                             'Nafaqah',
                             'Financial maintenance owed to dependants; a legal duty '
                                 'distinct from voluntary charity.',
                         ],
                         [
                             'Ikhfa’',
                             'Concealment; giving secretly, which the Qur’an calls '
                                 'better for the poor in 2:271.',
                         ],
                     ],
        'sources': [
                       {
                           'citation': 'Qur’an 2:261',
                           'kind': 'quran',
                           'grade': 'quran',
                           'url': '',
                           'note': 'The seed with seven ears as the image of generous '
                                       'spending.',
                       },
                       {
                           'citation': 'Qur’an 2:264',
                           'kind': 'quran',
                           'grade': 'quran',
                           'url': '',
                           'note': 'Reminders and harm nullify the reward of charity.',
                       },
                       {
                           'citation': 'Qur’an 3:92',
                           'kind': 'quran',
                           'grade': 'quran',
                           'url': '',
                           'note': 'Righteousness is reached by spending from what '
                                       'one loves.',
                       },
                       {
                           'citation': 'Sahih Muslim 1631',
                           'kind': 'hadith',
                           'grade': 'sahih',
                           'url': '',
                           'note': 'Three deeds continue after death, including '
                                       'ongoing charity.',
                       },
                       {
                           'citation': 'Sahih al-Bukhari 6021',
                           'kind': 'hadith',
                           'grade': 'sahih',
                           'url': '',
                           'note': 'Every good deed is charity.',
                       },
                   ],
        'quiz': [
                    {
                        'text': 'Which Qur’anic image describes those who spend their '
                                    'wealth in the way of Allah?',
                        'options': [
                                       'A lamp in a niche',
                                       'A grain that grows seven ears',
                                       'A mountain of gold',
                                       'A flowing river',
                                   ],
                        'correct_index': 1,
                        'explanation': 'Qur’an 2:261 compares generous spending to a '
                                           'grain that produces seven ears, each with a '
                                           'hundred grains.',
                        'section': 'The seed and its conditions',
                        'difficulty': 'easy',
                    },
                    {
                        'text': 'According to Qur’an 2:264, what nullifies a charity?',
                        'options': [
                                       'Giving it at night',
                                       'Giving to a relative',
                                       'Following it with reminders and harm',
                                       'Giving a small amount',
                                   ],
                        'correct_index': 2,
                        'explanation': 'The verse warns that reminding the recipient '
                                           'of the favour or harming him erases the '
                                           'reward, like rain washing soil off a rock.',
                        'section': 'The seed and its conditions',
                        'difficulty': 'easy',
                    },
                    {
                        'text': 'Which of the following is NOT one of the three deeds '
                                    'that continue after death in Sahih Muslim 1631?',
                        'options': [
                                       'Ongoing charity',
                                       'Beneficial knowledge',
                                       'A righteous child who prays for the parent',
                                       'A large house left to the family',
                                   ],
                        'correct_index': 3,
                        'explanation': 'The hadith names ongoing charity, beneficial '
                                           'knowledge and a righteous child’s prayer. A '
                                           'house is part of the estate, not one of the '
                                           'three named deeds.',
                        'section': 'Ongoing charity and modern forms',
                        'difficulty': 'medium',
                    },
                    {
                        'text': 'Why does Qur’an 2:280 turn the law of debt into a '
                                    'form of sadaqah?',
                        'options': [
                                       'It commands lending at high interest',
                                       'It requires debtors to pay immediately',
                                       'It urges respite for the debtor in hardship '
                                           'and praises forgiving the debt',
                                       'It forbids all borrowing',
                                   ],
                        'correct_index': 2,
                        'explanation': 'The verse tells creditors to wait when the '
                                           'debtor is struggling and says that writing '
                                           'off the debt is better for them.',
                        'section': 'Giving what you love, and giving breathing space',
                        'difficulty': 'medium',
                    },
                    {
                        'text': 'A student has no money but wants to give sadaqah. '
                                    'Which plan best reflects the Prophetic teaching?',
                        'options': [
                                       'Wait until graduation and then give a large sum',
                                       'Give a small amount anyway because the reward '
                                           'depends on amount alone',
                                       'Offer time and skill — tutor a child, help a '
                                           'neighbour, remove harm from the road — while '
                                           'giving any small sum silently',
                                       'Borrow money so that the gift looks impressive',
                                   ],
                        'correct_index': 2,
                        'explanation': 'The hadith “every good deed is charity” '
                                           '(Bukhari 6021) and the Prophet’s ﷺ examples '
                                           'widen sadaqah to non-financial acts.',
                        'section': 'Wider than zakat',
                        'difficulty': 'hard',
                    },
                    {
                        'text': 'A social media user posts photographs of poor '
                                    'families and asks for donations to a private '
                                    'account. Which response best applies the Qur’anic '
                                    'criteria?',
                        'options': [
                                       'Share it immediately because the intention is '
                                           'good',
                                       'Verify the account and the families’ privacy '
                                           'first, since concealment and dignity are '
                                           'Qur’anic values (2:271, 2:264)',
                                       'Ignore all charity appeals online',
                                       'Send money only if the post is public',
                                   ],
                        'correct_index': 1,
                        'explanation': 'The Qur’an praises concealment and forbids '
                                           'injuring recipients, while modern fraud makes '
                                           'verification part of stewardship; good '
                                           'intention does not remove the duty of care.',
                        'section': 'Ongoing charity and modern forms',
                        'difficulty': 'hard',
                    },
                ],
    },

    'Waqf': {
        'one_line': 'The endowment in Islamic law: its Khaybar origin, legal '
                        'conditions, the institutions it built and its modern forms.',
        'objectives': [
                          'Define waqf and explain the principle of preserving the '
                              'corpus while giving its yield.',
                          'State the conditions and common abuses of a valid endowment.',
                          'Describe how awqaf financed mosques, schools, hospitals '
                              'and wells.',
                          'Evaluate a modern cash or family endowment against '
                              'classical rules.',
                      ],
        'hook': 'Umar ibn al-Khattab came to the Prophet ﷺ with a piece of land at '
                    'Khaybar that he valued above anything else he owned. He asked what '
                    'to do with it. The answer became one of the most consequential '
                    'sentences in Muslim economic history: make the property itself '
                    'untouchable, and let its produce flow to the poor. From that answer '
                    'came schools, hospitals, aqueducts and manuscript libraries.',
        'beats': [
                     [
                         'The Khaybar precedent',
                         'The word *waqf* means to stop or hold back. In Islamic law '
                             'it denotes an endowment: a person ties up a property so '
                             'that it can never be sold, gifted or inherited, and directs '
                             'its produce or income to a lawful charitable purpose. The '
                             'classical formula is *habs al-asl wa sabil al-thamar*, '
                             'holding the principal while releasing its yield. Because '
                             'the original asset is preserved, the charity continues to '
                             'generate benefit long after the donor has passed away.\n'
                             '\n'
                             'The founding precedent is recorded in Sahih al-Bukhari '
                             '2737. Umar acquired land at Khaybar and asked the Prophet ﷺ '
                             'what to do with it. He said: “If you wish, you can make the '
                             'corpus unalienable and give its produce in charity.” Umar '
                             'then endowed it for the poor, his relatives, slaves, the '
                             'cause of Allah, guests and travellers, with the explicit '
                             'condition that it could not be sold, given as a gift or '
                             'inherited.\n'
                             '\n'
                             'The Qur’anic soil for this practice is 3:92, “You will '
                             'never attain righteousness until you spend from what you '
                             'love,” and 2:177, which lists relatives, orphans, the '
                             'needy, travellers and those who ask among the true objects '
                             'of generosity. The companions followed the Khaybar pattern. '
                             'Reports say ‘Uthman endowed the well of Rumah in Madinah '
                             'for the public, and its water became a vital lifeline for '
                             'the growing city.',
                     ],
                     [
                         'Conditions of a valid endowment',
                         'Classical jurists distilled four conditions from the '
                             'practice of the companions. First, the property must be '
                             'lawfully owned and lawfully acquired; a person cannot endow '
                             'stolen goods or property belonging to another. Second, the '
                             'purpose must be permitted: a waqf for a mosque, a school, a '
                             'cemetery, a well or poor relatives is valid, whereas a waqf '
                             'to fund gambling or a brewery is not. Third, the endowment '
                             'must be perpetual and irrevocable, so the asset remains '
                             'dedicated rather than returning to private ownership. '
                             'Fourth, a named administrator (*nazir*) must manage the '
                             'property, maintain it and distribute its yield according to '
                             'the deed.\n'
                             '\n'
                             'Because the corpus is locked, the administrator cannot sell '
                             'the land to pay salaries or treat the income as personal '
                             'property. He is a trustee, not an owner. The legal schools '
                             'differ on how much discretion he has to change the stated '
                             'purpose when circumstances shift, and modern awqaf often '
                             'obtain a court or fatwa ruling before selling or exchanging '
                             'property.\n'
                             '\n'
                             'One debated form is the *waqf ahli* or family endowment, in '
                             'which the yield goes first to the founder’s descendants and '
                             'then to charity. The Khaybar hadith itself lists relatives '
                             'among the beneficiaries, and Hanafi and Maliki '
                             'jurisprudence recognised family waqf. Shafi‘i jurists were '
                             'more restrictive about tying up property for descendants, '
                             'fearing it would be used to lock assets away from '
                             'legitimate heirs and creditors.',
                     ],
                     [
                         'What awqaf built',
                         'For more than a thousand years, the waqf was the engine of '
                             'Muslim civil society, funding public goods without relying '
                             'solely on state treasuries. The Prophet’s ﷺ mosque in '
                             'Madinah was expanded and maintained by endowments. Later, '
                             'endowed *madrasas* paid teachers, fed students and copied '
                             'books: the Nizamiyya in Baghdad, the great colleges of '
                             'Cairo and Damascus, and the scholarly centres of Timbuktu '
                             'and the Niger bend, whose manuscript collections were '
                             'housed, preserved and copied through local patronage, all '
                             'relied on endowments of land and property.\n'
                             '\n'
                             'The *bimaristan*, the endowed hospital, was another '
                             'landmark institution. The Mansuri hospital in Cairo, built '
                             'in the late thirteenth century, treated rich and poor '
                             'without charge and kept separate wards for surgery, fevers '
                             'and eye disease. Endowed wells, aqueducts, fountains, '
                             'bathhouses, bridges and caravanserais made cities liveable '
                             'for residents and travellers alike. An endowment deed might '
                             'specify the exact salary of a teacher, the price of ink and '
                             'the number of loaves for patients.\n'
                             '\n'
                             'This history is not mere nostalgia. It demonstrates a legal '
                             'technology for turning private wealth into durable public '
                             'benefit. It also reveals the risk of misuse and political '
                             'fragility: when colonial administrations replaced waqf '
                             'courts or when later governments seized endowment land, '
                             'schools, hospitals and libraries lost their financial base.',
                     ],
                     [
                         'Modern waqf: cash, shares and governance',
                         'Classical waqf was built on land and buildings, but the '
                             'underlying principle adapts to modern economies. **Cash '
                             'waqf** (*waqf al-nuqud*) existed in Ottoman practice: a '
                             'donor endows a sum of money, which is invested and the '
                             'profit spent on charity. Some early jurists objected that '
                             'money cannot produce a yield without riba; Ottoman and many '
                             'contemporary scholars allow it through lawful trade, '
                             'leasing or halal investment. **Waqf shares** and the '
                             'endowment of company equity are modern extensions, with '
                             'conditions set by the relevant law and deed, often funding '
                             'endowments for education and health.\n'
                             '\n'
                             'The modern temptation is to treat waqf as a tax shelter or '
                             'as a way to disinherit heirs. Both betray the institution. '
                             'A valid endowment needs a written, registered deed; a clear '
                             'charitable purpose; an independent administrator; audited '
                             'accounts; and transparent beneficiary rules. In places '
                             'where civil law does not recognise waqf, a charitable trust '
                             'can carry the same function.\n'
                             '\n'
                             'The difference between zakat and waqf is worth fixing '
                             'clearly: zakat is an annual obligation distributed to the '
                             'eight categories of 9:60, while waqf is a voluntary, '
                             'permanent dedication of assets whose profit may support a '
                             'mosque, school, clinic or water project for generations.',
                     ],
                 ],
        'text': [
                    'لَن تَنَالُواْ ٱلۡبِرَّ حَتَّىٰ تُنفِقُواْ مِمَّا تُحِبُّونَۚ '
                        'وَمَا تُنفِقُواْ مِن شَيۡءٖ فَإِنَّ ٱللَّهَ بِهِۦ عَلِيمٞ',
                    'Never will you attain the good [reward] until you spend [in the '
                        'way of Allah] from that which you love. And whatever you spend - '
                        'indeed, Allah is Knowing of it',
                    '3:92',
                    "Umar's Khaybar land is a living commentary on this verse: he "
                        'gave the property he valued most and made its benefit permanent. '
                        'The closing clause — Allah knows whatever you spend — is the '
                        'guarantee that no hidden or long-term gift is lost.',
                ],
        'hadith': [
                      'If you wish, you can make the corpus unalienable and give its '
                          'produce in charity.',
                      'Sahih al-Bukhari 2737, Book of Wills (the story of ‘Umar’s '
                          'land at Khaybar)',
                      'H — sahih',
                  ],
        'turn': 'Identify one public need in your neighbourhood that a one-off gift '
                    'would only patch — a school library, a clinic’s medicine cupboard, a '
                    'community borehole. Work out what a small permanent endowment would '
                    'have to earn each year to serve it, and who would administer it '
                    'honestly. You do not need to be wealthy to begin: the question is '
                    'whether you are willing to turn one asset you love into something '
                    'that keeps giving after your name is forgotten.',
        'slip': '**“Waqf is simply a large donation.”** A donation transfers the '
                    'money and it is spent. A waqf locks the principal and distributes '
                    'only its yield, which is why the Prophet ﷺ said “make the corpus '
                    'unalienable and give its produce” (Sahih al-Bukhari 2737). That is '
                    'also why an endowed property cannot be sold or inherited, and why '
                    'its administrator is accountable to the deed.',
        'practice': 'This week, talk to the trustee of one local mosque, school or '
                        'charity and ask two questions: do they hold any waqf or '
                        'endowment assets, and how are the accounts reported to the '
                        'community? If the answer is vague, write a short note proposing '
                        'a simple public annual account for endowed funds.',
        'recap': [
                     'Waqf holds the corpus permanently and spends its yield in '
                         'charity.',
                     'The Khaybar hadith of Umar (Bukhari 2737) is the founding '
                         'precedent.',
                     'A valid endowment needs lawful ownership, lawful purpose, '
                         'perpetuity and an administrator.',
                     'Awqaf built madrasas, hospitals, wells, fountains and libraries '
                         'for centuries.',
                     'Cash waqf and shares are modern forms; they need written deeds '
                         'and audited governance.',
                 ],
        'check': [
                     [
                         'Define waqf in one sentence using the classical formula.',
                         'Holding the principal (habs al-asl) and releasing its yield '
                             '(sabil al-thamar) to a lawful charitable purpose in '
                             'perpetuity.',
                     ],
                     [
                         'How does waqf differ from zakat?',
                         'Zakat is an obligatory annual percentage of qualifying '
                             'wealth distributed to the eight categories of 9:60; waqf is '
                             'a voluntary permanent dedication of an asset whose income '
                             'supports a named purpose.',
                     ],
                     [
                         'Why did some jurists object to cash waqf, and how did later '
                             'scholars answer them?',
                         'They argued money cannot yield without riba; Ottoman and '
                             'contemporary scholars replied that the endowed cash can be '
                             'invested in halal trade, leasing or profit-sharing and its '
                             'lawful profit spent on charity.',
                     ],
                 ],
        'key_terms': [
                         [
                             'Waqf',
                             'An irrevocable endowment that preserves an asset and '
                                 'devotes its yield to a lawful purpose.',
                         ],
                         [
                             'Nazir',
                             'The administrator or trustee responsible for managing '
                                 'an endowed asset.',
                         ],
                         [
                             'Waqf ahli',
                             'A family endowment whose beneficiaries are the '
                                 'founder’s descendants before charity.',
                         ],
                         [
                             'Cash waqf',
                             'An endowment of money invested lawfully, with profit '
                                 'spent on charitable purposes.',
                         ],
                         [
                             'Sadaqah jariyya',
                             'Ongoing charity; the Qur’anic and Prophetic category to '
                                 'which waqf belongs.',
                         ],
                     ],
        'sources': [
                       {
                           'citation': 'Qur’an 3:92',
                           'kind': 'quran',
                           'grade': 'quran',
                           'url': '',
                           'note': 'Righteousness through spending from what one loves.',
                       },
                       {
                           'citation': 'Qur’an 2:177',
                           'kind': 'quran',
                           'grade': 'quran',
                           'url': '',
                           'note': 'The list of beneficiaries that classical waqf '
                                       'deeds echo.',
                       },
                       {
                           'citation': 'Sahih al-Bukhari 2737',
                           'kind': 'hadith',
                           'grade': 'sahih',
                           'url': '',
                           'note': 'Umar’s Khaybar land: hold the corpus and give the '
                                       'produce.',
                       },
                       {
                           'citation': 'Sahih Muslim 1631',
                           'kind': 'hadith',
                           'grade': 'sahih',
                           'url': '',
                           'note': 'Ongoing charity continues after death.',
                       },
                       {
                           'citation': 'Ibn Qudamah, al-Mughni, Book of Waqf',
                           'kind': 'book',
                           'grade': 'scholarly',
                           'url': '',
                           'note': 'Classical Hanbali conditions and administration '
                                       'of waqf.',
                       },
                   ],
        'quiz': [
                    {
                        'text': 'In the Khaybar hadith, what did the Prophet ﷺ tell '
                                    '‘Umar to do with the land?',
                        'options': [
                                       'Sell it and distribute the price',
                                       'Hold the corpus and give its produce in charity',
                                       'Divide it equally among his children',
                                       'Give it to the state treasury',
                                   ],
                        'correct_index': 1,
                        'explanation': 'The Prophet ﷺ said: “If you wish, you can '
                                           'make the corpus unalienable and give its '
                                           'produce in charity” (Bukhari 2737).',
                        'section': 'The Khaybar precedent',
                        'difficulty': 'easy',
                    },
                    {
                        'text': 'Who is the nazir of a waqf?',
                        'options': [
                                       'The original donor’s eldest son',
                                       'The local judge',
                                       'The administrator or trustee of the endowment',
                                       'The largest beneficiary',
                                   ],
                        'correct_index': 2,
                        'explanation': 'The nazir is the administrator named by the '
                                           'deed to manage the property and distribute '
                                           'its yield according to its terms.',
                        'section': 'Conditions of a valid endowment',
                        'difficulty': 'easy',
                    },
                    {
                        'text': 'Which feature distinguishes a valid waqf from an '
                                    'ordinary charity?',
                        'options': [
                                       'It is always paid annually at Ramadan',
                                       'The corpus is permanently held and cannot be '
                                           'sold or inherited',
                                       'It must be distributed to all eight asnaf',
                                       'It must be paid in gold',
                                   ],
                        'correct_index': 1,
                        'explanation': 'Waqf ties up the asset in perpetuity; '
                                           'ordinary charity spends the gift itself. The '
                                           'other features belong to zakat or to '
                                           'particular assets.',
                        'section': 'Conditions of a valid endowment',
                        'difficulty': 'medium',
                    },
                    {
                        'text': 'Why is the Mansuri hospital in Cairo often cited in '
                                    'discussions of waqf?',
                        'options': [
                                       'It was the first mosque in Egypt',
                                       'It was an endowed hospital treating patients '
                                           'without charge',
                                       'It was funded by zakat al-fitr',
                                       'It was built by the Prophet ﷺ',
                                   ],
                        'correct_index': 1,
                        'explanation': 'The bimaristan was supported by endowment '
                                           'income and provided free care, showing waqf’s '
                                           'role in public health.',
                        'section': 'What awqaf built',
                        'difficulty': 'medium',
                    },
                    {
                        'text': 'A donor wants to endow cash so that its profit funds '
                                    'a school but worries that any investment is riba. '
                                    'What is the fairest response?',
                        'options': [
                                       'Cash waqf is always invalid in every school',
                                       'Some classical jurists objected to cash waqf, '
                                           'but Ottoman and many contemporary scholars '
                                           'permit it when the money is invested in halal '
                                           'ways',
                                       'Cash waqf is obligatory on every Muslim',
                                       'The donor should keep the cash idle forever',
                                   ],
                        'correct_index': 1,
                        'explanation': 'The objection and the permission both exist '
                                           'in the tradition; the conditions are lawful '
                                           'investment and charitable use of the yield.',
                        'section': 'Modern waqf: cash, shares and governance',
                        'difficulty': 'hard',
                    },
                    {
                        'text': 'A family proposes a waqf for land whose deed names '
                                    'only the founder’s sons as beneficiaries and gives '
                                    'nothing to charity. What is the main legal issue?',
                        'options': [
                                       'A waqf must have a charitable purpose '
                                           'eventually and is subject to the rules on '
                                           'family waqf, which the schools debate',
                                       'Waqf may never benefit relatives in any school',
                                       'The land must first pay zakat to the eight '
                                           'asnaf',
                                       'The deed is automatically valid because the '
                                           'family agreed',
                                   ],
                        'correct_index': 0,
                        'explanation': 'Family waqf was recognised by Hanafi and '
                                           'Maliki jurists and is mentioned in the '
                                           'Khaybar hadith, but it must end in charity '
                                           'and not be used to defeat heirs or creditors; '
                                           'Shafi‘i jurists were more restrictive.',
                        'section': 'Modern waqf: cash, shares and governance',
                        'difficulty': 'hard',
                    },
                ],
    },

    'Fasting rules': {
        'one_line': 'Ramadan fasting trains believers in taqwa through disciplined '
                        "abstention from dawn to sunset, grounded in clear Qur'anic "
                        'boundaries and prophetic mercy.',
        'objectives': [
                          'Define sawm, its daily time window from Fajr to Maghrib, '
                              'and the conditions of niyyah across Sunni schools.',
                          "Identify the Qur'anic verses (2:183-187) and hadiths "
                              "(Bukhari 1891, Muslim 1080) governing fasting's obligation "
                              'and ethics.',
                          'Distinguish actions that nullify the fast from '
                              'non-nullifying occurrences and cases of genuine '
                              'forgetfulness.',
                          'Apply the spiritual purpose of taqwa by pairing physical '
                              'abstention with guarded speech, suhur, and prompt iftar.',
                      ],
        'hook': 'You wake up at noon during Ramadan, realize you drank a glass of '
                    'water an hour ago without thinking, and panic that your day is '
                    'ruined. Did you just lose your fast, or does Islamic law treat '
                    'forgetfulness differently? Understanding the boundaries of sawm '
                    'replaces anxiety with clarity and purpose.',
        'beats': [
                     [
                         'The Obligation of Sawm in Ramadan',
                         'Fasting, or **sawm**, is the fourth pillar of Islam and '
                             'becomes obligatory on every sane, adult Muslim who is '
                             'physically able and not traveling during the lunar month of '
                             'Ramadan. The fast begins at true dawn, **Fajr**, when a '
                             'faint horizontal light appears on the eastern horizon, and '
                             "ends at sunset, **Maghrib**, when the sun's disc disappears "
                             'completely. Throughout this daylight window, a Muslim '
                             'abstains from all food, drink, smoking, and marital '
                             'intimacy solely as an act of sincere worship and obedience.\n'
                             '\n'
                             'Validity depends on **niyyah**, the conscious intention to '
                             "fast for Allah's sake. Across the Sunni legal schools, the "
                             'timing of this intention differs slightly: the Maliki, '
                             "Shafi'i, and Hanbali schools require forming the intention "
                             'during the night before Fajr for an obligatory Ramadan '
                             'fast, whereas the Hanafi school permits forming it up until '
                             'midday, provided nothing has broken the fast since dawn. In '
                             'all schools, niyyah is an act of the heart rather than a '
                             'spoken formula.\n'
                             '\n'
                             'Muslims are encouraged to rise before Fajr for **suhur**, '
                             'the pre-dawn meal, even if only a sip of water, which '
                             'provides physical strength and carries prophetic blessing. '
                             'When Maghrib arrives, the Sunnah is to hasten the '
                             '**iftar**, breaking the fast promptly as soon as sunset is '
                             'confirmed—ideally with fresh or dried dates, or with water '
                             'if dates are unavailable—before offering the evening '
                             'prayer.',
                     ],
                     [
                         "Qur'anic Mandate and Prophetic Guidance",
                         'The foundational command appears in Surah al-Baqarah '
                             '(2:183-187). Verse 2:183 establishes the obligation and its '
                             'goal: fasting is prescribed for believers just as it was '
                             'prescribed for those before them, so that they may attain '
                             '**taqwa** (God-consciousness). Verse 2:184 grants '
                             'exemptions for the sick and travelers, who make up missed '
                             'days later, while those unable to fast due to chronic '
                             'illness or old age feed a needy person instead.\n'
                             '\n'
                             'Verse 2:185 specifies Ramadan as the month in which the '
                             "Qur'an was revealed as guidance for humanity, commanding "
                             'anyone who witnesses the month to fast it. Verse 2:187 then '
                             'clarifies the nightly boundaries: eating, drinking, and '
                             'marital intimacy are lawful during the nights of Ramadan '
                             'until the white thread of dawn becomes distinct from the '
                             'black thread of night, after which the fast is completed '
                             'until nightfall.\n'
                             '\n'
                             "Prophetic traditions reinforce these Qur'anic boundaries "
                             'while emphasizing spiritual sincerity and mercy. In Sahih '
                             'al-Bukhari (1891), the Prophet Muhammad, peace be upon him, '
                             'taught clearly that whoever does not give up false speech '
                             'and acting upon it, Allah has no need of his giving up food '
                             'and drink. In Sahih Muslim (1080), he highlighted the '
                             'blessing of suhur, stating that the distinction between our '
                             'fasting and the fasting of the People of the Book is taking '
                             'the pre-dawn meal, which sustains the worshipper.',
                     ],
                     [
                         'What Breaks the Fast and What Does Not',
                         'Fasting is invalidated by deliberate actions that breach '
                             'its physical boundaries between Fajr and Maghrib. These '
                             '**nullifiers** include intentionally eating or drinking, '
                             'smoking or inhaling tobacco, and engaging in marital '
                             'intimacy. Deliberate vomiting—inducing oneself to throw '
                             'up—also breaks the fast, as does the onset of menstruation '
                             'or postpartum bleeding. When a fast is broken intentionally '
                             'without a valid excuse, the person must make up the day, '
                             'and deliberate marital intimacy during Ramadan additionally '
                             'requires a major expiation (**kaffarah**).\n'
                             '\n'
                             'By contrast, several common occurrences do not nullify the '
                             "fast. Swallowing one's own saliva, accidentally inhaling "
                             'dust or flour, or experiencing unintentional vomiting '
                             'leaves the fast intact. Using a **miswak** (toothstick) or '
                             'brushing teeth carefully without swallowing toothpaste is '
                             'permitted, as is rinsing the mouth and nose during ablution '
                             'without excessive gargling. Medical injections that are '
                             'non-nutritive, eye drops, and ear drops are also widely '
                             'accepted as non-nullifying because they do not enter the '
                             'stomach as nourishment.\n'
                             '\n'
                             "Crucially, **forgetfulness** is pardoned by Allah's mercy. "
                             'If a fasting person eats or drinks out of genuine '
                             'forgetfulness, their fast remains completely valid; they '
                             'simply stop as soon as they remember, spit out anything '
                             'remaining in the mouth, and continue until Maghrib without '
                             'needing to make up the day. Likewise, waking up in a state '
                             'of major ritual impurity does not prevent starting the '
                             'fast.',
                     ],
                     [
                         'Taqwa Over Hunger: Living the Purpose of Fasting',
                         'A common misconception reduces fasting to a physical test '
                             'of endurance, as if hunger and thirst were goals in '
                             "themselves. Yet Qur'an 2:183 states clearly that fasting "
                             'was prescribed so that believers may cultivate **taqwa**—a '
                             'vigilant awareness of Allah that reshapes both inward '
                             'character and outward conduct. By willingly refraining from '
                             'lawful food and drink during the day, the soul learns to '
                             'restrain unlawful desires, turning daily discipline into '
                             'lasting moral strength.\n'
                             '\n'
                             'In practice, this means guarding the tongue, eyes, and '
                             'heart alongside the stomach. As Sahih al-Bukhari 1891 '
                             'warns, backbiting, lying, and quarreling strip the fast of '
                             'its spiritual fruit even if the person remains hungry and '
                             'thirsty until sunset. When provoked, a fasting Muslim '
                             'responds with patience and dignity rather than anger, '
                             'remembering that every moment of quiet restraint is '
                             'observed by Allah. Moreover, fasting is not meant to be a '
                             'display of piety; it is an intimate act between the servant '
                             'and Allah.\n'
                             '\n'
                             'Balancing physical care with spiritual focus also prevents '
                             'unnecessary hardship. Taking suhur before dawn, hastening '
                             'iftar with dates and water at Maghrib, and using valid '
                             'exemptions during illness or travel reflect the ease Allah '
                             'intends for His servants rather than extreme asceticism. '
                             'When approached with sincerity, Ramadan becomes a yearly '
                             'renewal of gratitude, self-control, and active compassion '
                             'for those who experience hunger without choice, inspiring '
                             'generosity in charity and community.',
                     ],
                 ],
        'text': [
                    'يَـٰٓأَيُّهَا ٱلَّذِينَ ءَامَنُواْ كُتِبَ عَلَيۡكُمُ ٱلصِّيَامُ '
                        'كَمَا كُتِبَ عَلَى ٱلَّذِينَ مِن قَبۡلِكُمۡ لَعَلَّكُمۡ '
                        'تَتَّقُونَ',
                    'O you who have believed, decreed upon you is fasting as it was '
                        'decreed upon those before you that you may become righteous',
                    '2:183',
                    'Notice that the verse immediately links the physical obligation '
                        'of fasting to its inner goal: cultivating taqwa, or '
                        'God-consciousness.',
                ],
        'hadith': [
                      'Whoever does not give up forged speech and evil actions, Allah '
                          'is not in need of his leaving his food and drink.',
                      'Sahih al-Bukhari 1891',
                      'H — sahih',
                  ],
        'turn': 'This lesson asks you to approach fasting as a deliberate act of '
                    'worship rather than a mere endurance test. Set your intention '
                    'sincerely before dawn, rise for suhur even with a sip of water, and '
                    'break your fast promptly at Maghrib. Above all, guard your tongue '
                    'from falsehood and quarreling, letting physical restraint train your '
                    'heart in constant awareness of Allah.',
        'slip': 'Many people assume that any accidental sip of water or food during '
                    'Ramadan automatically invalidates the fast and requires making up '
                    'the day. In reality, genuine forgetfulness is pardoned: you simply '
                    'stop as soon as you remember, spit out anything in your mouth, and '
                    'continue until Maghrib with your fast completely valid.',
        'practice': 'During your next fast, wake up for suhur—even if only for '
                        'water—and pair your daylight abstention with a deliberate effort '
                        'to avoid backbiting or angry responses.',
        'recap': [
                     'Sawm means abstaining from food, drink, smoking, and intimacy '
                         'until Maghrib.',
                     'Niyyah is an intention of the heart formed before Fajr or midday.',
                     'Suhur brings prophetic blessing, and iftar is hastened at '
                         'sunset with dates.',
                     'Deliberate nullifiers break the fast, while genuine '
                         'forgetfulness leaves it valid.',
                     'Fasting aims to cultivate taqwa and moral restraint, not mere '
                         'physical hunger.',
                 ],
        'check': [
                     [
                         'How do Sunni legal schools differ on the timing of niyyah '
                             'for an obligatory Ramadan fast?',
                         "The Maliki, Shafi'i, and Hanbali schools require forming "
                             'the intention during the night before Fajr, whereas the '
                             'Hanafi school permits forming it until midday if nothing '
                             'broke the fast.',
                     ],
                     [
                         'What should a fasting person do if they accidentally eat or '
                             'drink out of forgetfulness?',
                         'They should stop immediately upon remembering, spit out '
                             'anything remaining in their mouth, and continue fasting '
                             'until Maghrib, as their fast remains completely valid '
                             'without needing a makeup.',
                     ],
                     [
                         'According to Sahih al-Bukhari 1891, what renders physical '
                             'fasting spiritually hollow?',
                         'Continuing in false speech and acting upon it strips the '
                             'fast of its spiritual value, because Allah has no need of '
                             'someone merely giving up food and drink.',
                     ],
                 ],
        'key_terms': [
                         [
                             'Sawm',
                             'Obligatory or voluntary fasting from true dawn (Fajr) '
                                 'to sunset (Maghrib) as an act of worship.',
                         ],
                         [
                             'Niyyah',
                             'The conscious intention of the heart to fast for '
                                 "Allah's sake.",
                         ],
                         [
                             'Suhur',
                             'The blessed pre-dawn meal taken before Fajr to sustain '
                                 'the fasting person.',
                         ],
                         [
                             'Iftar',
                             'Breaking the fast promptly at sunset (Maghrib), ideally '
                                 'with dates or water.',
                         ],
                         [
                             'Taqwa',
                             'Vigilant God-consciousness that guides inward character '
                                 'and outward conduct.',
                         ],
                     ],
        'sources': [
                       {
                           'citation': "Qur'an 2:183-187",
                           'kind': 'quran',
                           'grade': 'quran',
                           'url': '',
                           'note': 'Establishes Ramadan fasting, its goal of taqwa, '
                                       'and daily boundaries.',
                       },
                       {
                           'citation': 'Sahih al-Bukhari 1891',
                           'kind': 'hadith',
                           'grade': 'sahih',
                           'url': '',
                           'note': 'Warns that false speech undermines the spiritual '
                                       'purpose of fasting.',
                       },
                       {
                           'citation': 'Sahih Muslim 1080',
                           'kind': 'hadith',
                           'grade': 'sahih',
                           'url': '',
                           'note': 'Highlights the prophetic blessing and distinction '
                                       'of taking suhur.',
                       },
                   ],
        'quiz': [
                    {
                        'text': 'When does the daily fast begin and end?',
                        'options': [
                                       'From midnight until sunset',
                                       'From true dawn (Fajr) until sunset (Maghrib)',
                                       'From sunrise until midnight',
                                       'From Fajr until the evening prayer (Isha)',
                                   ],
                        'correct_index': 1,
                        'explanation': 'Fasting begins at true dawn (Fajr) and ends '
                                           'at sunset (Maghrib). Midnight, sunrise, and '
                                           'Isha do not mark the legal boundaries of '
                                           'sawm.',
                        'section': 'The Obligation of Sawm in Ramadan',
                        'difficulty': 'easy',
                    },
                    {
                        'text': 'What is the Sunnah regarding breaking the fast at '
                                    'Maghrib?',
                        'options': [
                                       'Hastening iftar with dates or water as soon '
                                           'as sunset is confirmed',
                                       'Waiting until after the Maghrib prayer to eat',
                                       'Delaying iftar until the stars appear',
                                       'Drinking only milk before eating',
                                   ],
                        'correct_index': 0,
                        'explanation': 'The Sunnah is to hasten iftar promptly at '
                                           'sunset with dates or water before praying '
                                           'Maghrib, rather than delaying it.',
                        'section': 'The Obligation of Sawm in Ramadan',
                        'difficulty': 'easy',
                    },
                    {
                        'text': "According to Qur'an 2:184, what is required of "
                                    'someone unable to fast due to chronic illness or old '
                                    'age?',
                        'options': [
                                       'They must fast every other day instead',
                                       'They have no obligation at all',
                                       'They feed a needy person in place of fasting',
                                       'They must make up the days in winter',
                                   ],
                        'correct_index': 2,
                        'explanation': 'Verse 2:184 prescribes feeding a needy person '
                                           'for those permanently unable to fast, whereas '
                                           'temporary illness or travel requires making '
                                           'up missed days later.',
                        'section': "Qur'anic Mandate and Prophetic Guidance",
                        'difficulty': 'medium',
                    },
                    {
                        'text': 'Which source highlights taking suhur as the '
                                    'distinction between Muslim fasting and that of the '
                                    'People of the Book?',
                        'options': [
                                       "Qur'an 2:183",
                                       "Qur'an 2:187",
                                       'Sahih al-Bukhari 1891',
                                       'Sahih Muslim 1080',
                                   ],
                        'correct_index': 3,
                        'explanation': 'Sahih Muslim 1080 specifically mentions suhur '
                                           'as this distinction, while Bukhari 1891 '
                                           "addresses false speech and the Qur'anic "
                                           'verses cover obligation and boundaries.',
                        'section': "Qur'anic Mandate and Prophetic Guidance",
                        'difficulty': 'medium',
                    },
                    {
                        'text': 'If a fasting person realizes they just swallowed a '
                                    'sip of water out of genuine forgetfulness, what '
                                    'should they do?',
                        'options': [
                                       'Eat normally for the rest of the day and make '
                                           'it up later',
                                       'Stop immediately, spit out any remaining '
                                           'water, and continue fasting',
                                       'Continue fasting but repeat the day after '
                                           'Ramadan',
                                       'Perform a major expiation (kaffarah)',
                                   ],
                        'correct_index': 1,
                        'explanation': 'Forgetfulness is pardoned; the person stops '
                                           'immediately and continues fasting until '
                                           'Maghrib without needing to make up the day or '
                                           'pay kaffarah.',
                        'section': 'What Breaks the Fast and What Does Not',
                        'difficulty': 'medium',
                    },
                    {
                        'text': 'Why does the lesson emphasize taqwa over physical '
                                    'hunger?',
                        'options': [
                                       'Because fasting is meant to cultivate '
                                           'God-consciousness and moral restraint',
                                       'Because physical hunger is discouraged during '
                                           'Ramadan',
                                       'Because spiritual intention replaces the need '
                                           'for physical abstention',
                                       'Because taqwa exempts believers from guarding '
                                           'their speech',
                                   ],
                        'correct_index': 0,
                        'explanation': "Qur'an 2:183 states fasting is prescribed to "
                                           'attain taqwa, meaning physical abstention '
                                           'must be paired with moral restraint rather '
                                           'than treated as mere endurance.',
                        'section': 'Taqwa Over Hunger: Living the Purpose of Fasting',
                        'difficulty': 'hard',
                    },
                ],
    },

    'Exemptions from fasting': {
        'one_line': 'Islamic law pairs the obligation of Ramadan fasting with '
                        'compassionate exemptions governed by qada, fidyah, and the '
                        "Qur'anic principle of ease.",
        'objectives': [
                          'Distinguish between temporary exemptions requiring qada '
                              'and permanent exemptions requiring fidyah.',
                          "Identify the Qur'anic and prophetic foundations for "
                              'concessions during illness and travel.',
                          'Compare how the four Sunni schools rule on pregnancy and '
                              'breastfeeding exemptions.',
                          'Apply classical hardship principles to modern medical '
                              'treatments and genuinely arduous labour.',
                      ],
        'hook': "A diabetic grandfather insists on fasting despite his doctor's "
                    'warning, while a healthy young traveller skips his fast simply '
                    'because the journey feels inconvenient. Both misunderstand how '
                    'Islamic law balances devotion with mercy. When does fasting become '
                    'harmful, and when is an exemption actually valid?',
        'beats': [
                     [
                         'Ease and obligation in Ramadan fasting',
                         'Fasting in Ramadan is an obligation upon every sane, adult '
                             'Muslim who is able to perform it, yet Islamic law pairs '
                             "this duty with explicit concessions. The Qur'an states "
                             'directly in Surah al-Baqarah (2:185): "Allah intends for '
                             'you ease and does not intend for you hardship." Rather than '
                             'treating exemptions as loopholes or signs of weak faith, '
                             'classical Sunni jurisprudence views them as integral to the '
                             "law's mercy.\n"
                             '\n'
                             'Two primary mechanisms govern missed fasts: **qada** '
                             '(making up missed days after Ramadan) and **fidyah** '
                             '(feeding a poor person for each missed day when fasting is '
                             'permanently impossible). Children who have not reached '
                             'puberty are not yet legally obligated to fast, though '
                             'parents traditionally encourage them to practise gradually. '
                             'Understanding who qualifies for an exemption, and which '
                             'mechanism applies, prevents both unnecessary self-harm and '
                             'careless abandonment of a pillar of Islam.\n'
                             '\n'
                             'Notice also the distinction between temporary and permanent '
                             'incapacity. A traveller or someone recovering from a brief '
                             'fever expects to fast later, whereas an elderly person with '
                             'failing strength cannot. Similarly, Islamic law '
                             'distinguishes genuine hardship (*mashaqqah*) from ordinary '
                             'discomfort such as mild hunger or thirst. Scholars '
                             'emphasise that Muslims should neither rush to declare '
                             'themselves exempt without valid cause nor refuse a clear '
                             'concession when fasting threatens their health. Both '
                             "extremes distort the balance that the Qur'anic principle of "
                             'ease establishes.',
                     ],
                     [
                         "Qur'anic foundations for travel, illness, and compensation",
                         "The primary Qur'anic mandate for exemptions appears in "
                             'Surah al-Baqarah (2:184-185). Verse 184 states: "Whoever '
                             'among you is ill or on a journey, then an equal number of '
                             'other days," establishing **qada** for temporary illness '
                             'and travel. The same verse adds that those who can only '
                             'fast with severe difficulty may pay a **fidyah** by feeding '
                             'a needy person, a ruling later narrowed by verse 185 to the '
                             'elderly and chronically ill who have no prospect of '
                             'recovery.\n'
                             '\n'
                             'Other verses reinforce this framework of proportional '
                             'obligation. In Surah al-Baqarah (2:196), pilgrims unable to '
                             'complete certain rites due to illness or head injury are '
                             'permitted a **fidyah** of fasting, charity, or sacrifice, '
                             'demonstrating that physical incapacity consistently unlocks '
                             'structured alternatives. Likewise, Surah al-Nisa (4:43) '
                             'permits dry ablution (*tayammum*) when a believer is ill or '
                             'travelling and cannot use water, illustrating a broader '
                             "Qur'anic pattern: bodily hardship alters ritual form "
                             'without erasing spiritual accountability.\n'
                             '\n'
                             'Prophetic practice confirms that taking these concessions '
                             'is praiseworthy. In a hadith recorded in *Sahih Muslim*, '
                             'the Prophet Muhammad (peace be upon him) said during a '
                             'journey: "It is not righteousness to fast while '
                             'travelling," when he saw a man exhausted by the heat. '
                             "Together, these texts show that the Qur'an and Sunnah treat "
                             'travel and sickness as legitimate legal grounds for '
                             'deferring or substituting the fast.',
                     ],
                     [
                         'Categories of exemption and Sunni school differences',
                         'Sunni jurists classify exemptions into those requiring '
                             '**qada** alone, those requiring **fidyah** alone, and those '
                             'where schools differ. Temporary illness and valid travel, '
                             'typically defined by a minimum distance of roughly 80 '
                             'kilometres in most schools, require **qada** after Ramadan. '
                             'Women experiencing menstruation or postpartum bleeding '
                             '(*nifas*) are strictly forbidden to fast and must make up '
                             'the missed days later; this obligation of **qada** is '
                             'agreed upon across the four Sunni schools.\n'
                             '\n'
                             'By contrast, the elderly who are too frail to fast and '
                             'patients with incurable chronic illnesses owe **fidyah** '
                             'for each missed day rather than **qada**, because they are '
                             'not expected to regain the ability to fast. If someone '
                             'recovers unexpectedly after paying **fidyah**, scholars '
                             'differ on whether **qada** becomes due, though most hold '
                             'that the **fidyah** suffices for the past incapacity. In '
                             'all cases, the **fidyah** equals one modest meal for a poor '
                             'person per day.\n'
                             '\n'
                             'Pregnancy and breastfeeding attract notable differences '
                             'among the Sunni schools. In the Hanafi school, a pregnant '
                             'or nursing woman who fears harm to herself or her child '
                             "breaks the fast and owes only **qada**. The Shafi'i and "
                             'Hanbali schools require **qada** alone if she fears for '
                             'herself, but both **qada** and **fidyah** if she breaks the '
                             'fast solely out of fear for the child. The Maliki school '
                             'requires **qada** for pregnancy and **qada** plus '
                             '**fidyah** for breastfeeding.',
                     ],
                     [
                         'Medical realities, arduous work, and pastoral care',
                         'Modern medical conditions require careful application of '
                             'these classical rules. Patients who depend on daytime oral '
                             'medication, insulin-dependent diabetics at risk of '
                             'hypoglycaemia, and individuals undergoing regular '
                             'haemodialysis often cannot fast safely. In such cases, '
                             'Muslim physicians and jurists work together: if a condition '
                             'is permanent, **fidyah** applies; if a treatment schedule '
                             'can be adjusted without harm, the patient fasts or performs '
                             '**qada** later.\n'
                             '\n'
                             'Another frequent question concerns genuinely arduous '
                             'labour, such as heavy construction or agricultural work in '
                             'extreme summer heat. Jurists distinguish true hardship from '
                             'ordinary inconvenience: a worker who can reasonably take '
                             'leave or shift hours must fast, whereas someone facing real '
                             'danger of collapse or severe dehydration may break the fast '
                             'and make it up later. Even then, the worker should begin '
                             'the fast with sincere intention and break it only if the '
                             'hardship actually becomes unbearable.\n'
                             '\n'
                             'Finally, community leaders and family members must avoid '
                             'two opposite errors. They should never rush to declare '
                             'someone exempt without checking whether a safe adjustment '
                             'exists, nor should they fail to advise elderly, pregnant, '
                             'or chronically ill believers who feel guilty about '
                             "accepting Allah's concession. Sound guidance pairs legal "
                             'precision with compassion, ensuring that worship remains '
                             'both faithful and sustainable. A brief conversation with a '
                             'knowledgeable scholar and a trusted doctor often resolves '
                             'doubts before Ramadan even begins.',
                     ],
                 ],
        'text': [
                    'شَهۡرُ رَمَضَانَ ٱلَّذِيٓ أُنزِلَ فِيهِ ٱلۡقُرۡءَانُ هُدٗى '
                        'لِّلنَّاسِ وَبَيِّنَٰتٖ مِّنَ ٱلۡهُدَىٰ وَٱلۡفُرۡقَانِۚ فَمَن '
                        'شَهِدَ مِنكُمُ ٱلشَّهۡرَ فَلۡيَصُمۡهُۖ وَمَن كَانَ مَرِيضًا أَوۡ '
                        'عَلَىٰ سَفَرٖ فَعِدَّةٞ مِّنۡ أَيَّامٍ أُخَرَۗ يُرِيدُ ٱللَّهُ '
                        'بِكُمُ ٱلۡيُسۡرَ وَلَا يُرِيدُ بِكُمُ ٱلۡعُسۡرَ وَلِتُكۡمِلُواْ '
                        'ٱلۡعِدَّةَ وَلِتُكَبِّرُواْ ٱللَّهَ عَلَىٰ مَا هَدَىٰكُمۡ '
                        'وَلَعَلَّكُمۡ تَشۡكُرُونَ',
                    'The month of Ramadhan [is that] in which was revealed the '
                        "Qur'an, a guidance for the people and clear proofs of guidance "
                        'and criterion. So whoever sights [the new moon of] the month, '
                        'let him fast it; and whoever is ill or on a journey - then an '
                        'equal number of other days. Allah intends for you ease and does '
                        'not intend for you hardship and [wants] for you to complete the '
                        'period and to glorify Allah for that [to] which He has guided '
                        'you; and perhaps you will be grateful',
                    '2:185',
                    'Notice how this verse grounds Ramadan concessions in divine '
                        'mercy rather than human convenience, linking ease directly to '
                        'gratitude.',
                ],
        'hadith': [
                      'It is not righteousness to fast while travelling.',
                      'Sahih Muslim, Book of Fasting',
                      'H — sahih',
                  ],
        'turn': 'Approach Ramadan exemptions with both humility and legal clarity. If '
                    'you are healthy, prepare to fast with gratitude and avoid stretching '
                    'ordinary discomfort into an excuse. If you face genuine illness, '
                    "travel, pregnancy, or frailty, accept Allah's concession without "
                    'guilt. Consult a knowledgeable scholar and a trusted physician '
                    'before Ramadan so your worship remains safe, informed, and '
                    'spiritually grounded.',
        'slip': 'Many people assume that taking a valid exemption is a sign of weak '
                    'faith, or that elderly and chronically ill believers must still '
                    'attempt to fast until they collapse. In reality, Surah al-Baqarah '
                    '(2:185) explicitly states that Allah intends ease, not hardship, and '
                    'the Prophet (peace be upon him) rebuked exhausting oneself '
                    'unnecessarily on a journey. Refusing a clear concession distorts the '
                    'mercy of Islamic law.',
        'practice': 'Before Ramadan begins, review any chronic medications or '
                        'demanding work schedules in your household and note whether '
                        'qada, fidyah, or a medical adjustment applies.',
        'recap': [
                     'Allah intends ease and not hardship in Ramadan fasting.',
                     'Temporary illness and valid travel require qada after Ramadan.',
                     'Permanent frailty or incurable illness requires fidyah per '
                         'missed day.',
                     'Sunni schools differ on fidyah alongside qada for pregnancy and '
                         'nursing.',
                     'Sound guidance pairs legal precision with medical advice and '
                         'compassion.',
                 ],
        'check': [
                     [
                         'What is the difference between qada and fidyah?',
                         'Qada means making up missed fasts after Ramadan for '
                             'temporary incapacity, whereas fidyah means feeding a poor '
                             'person for each day when fasting is permanently impossible.',
                     ],
                     [
                         'How do Sunni schools differ on pregnancy and breastfeeding '
                             'exemptions?',
                         "Hanafis require qada only; Shafi'is and Hanbalis add fidyah "
                             'if she fears solely for the child; Malikis require qada for '
                             'pregnancy and qada plus fidyah for breastfeeding.',
                     ],
                     [
                         'When may a worker in arduous labour break the fast?',
                         'Only when facing real danger of collapse or severe '
                             'dehydration, after beginning the fast with intention and '
                             'exhausting reasonable options like shifting hours.',
                     ],
                 ],
        'key_terms': [
                         [
                             'Qada',
                             'Making up missed Ramadan fasts on an equal number of '
                                 'days after the month ends.',
                         ],
                         [
                             'Fidyah',
                             'Feeding one poor person a modest meal for each missed '
                                 'fast due to permanent incapacity.',
                         ],
                         [
                             'Mashaqqah',
                             'Genuine, severe hardship that threatens health or '
                                 'safety, distinct from ordinary hunger or inconvenience.',
                         ],
                         [
                             'Nifas',
                             'Postpartum bleeding following childbirth, during which '
                                 'fasting is forbidden and qada is required.',
                         ],
                         [
                             'Tayammum',
                             'Dry ablution permitted when illness or travel prevents '
                                 "using water, illustrating Qur'anic ritual "
                                 'accommodation.',
                         ],
                     ],
        'sources': [
                       {
                           'citation': "Qur'an 2:184-185",
                           'kind': 'quran',
                           'grade': 'quran',
                           'url': '',
                           'note': 'Establishes qada, fidyah, and the principle of '
                                       'ease.',
                       },
                       {
                           'citation': "Qur'an 2:196",
                           'kind': 'quran',
                           'grade': 'quran',
                           'url': '',
                           'note': 'Shows fidyah options for physical incapacity '
                                       'during pilgrimage.',
                       },
                       {
                           'citation': "Qur'an 4:43",
                           'kind': 'quran',
                           'grade': 'quran',
                           'url': '',
                           'note': 'Permits dry ablution during illness or travel.',
                       },
                       {
                           'citation': 'Sahih Muslim, Book of Fasting',
                           'kind': 'hadith',
                           'grade': 'sahih',
                           'url': '',
                           'note': 'Reports the Prophet discouraging exhausting fasts '
                                       'during travel.',
                       },
                   ],
        'quiz': [
                    {
                        'text': 'Which two mechanisms govern missed Ramadan fasts in '
                                    'classical Sunni jurisprudence?',
                        'options': [
                                       'Qada and fidyah',
                                       'Zakat and sadaqah',
                                       'Tayammum and ghusl',
                                       'Iftar and suhur',
                                   ],
                        'correct_index': 0,
                        'explanation': 'Qada makes up temporary misses, while fidyah '
                                           'feeds the poor for permanent incapacity; the '
                                           'other pairs are unrelated.',
                        'section': 'Ease and obligation in Ramadan fasting',
                        'difficulty': 'easy',
                    },
                    {
                        'text': 'What is the minimum travel distance typically '
                                    'required for a valid travel exemption in most Sunni '
                                    'schools?',
                        'options': [
                                       'Roughly 20 kilometres',
                                       'Roughly 80 kilometres',
                                       'Roughly 150 kilometres',
                                       'Roughly 300 kilometres',
                                   ],
                        'correct_index': 1,
                        'explanation': 'Most Sunni schools set the threshold around '
                                           '80 kilometres; the other distances are either '
                                           'too short or too long.',
                        'section': 'Categories of exemption and Sunni school '
                                       'differences',
                        'difficulty': 'easy',
                    },
                    {
                        'text': 'Why does Surah al-Nisa (4:43) appear alongside '
                                    'fasting verses in discussions of exemptions?',
                        'options': [
                                       'It abolishes fasting for all travellers',
                                       'It sets the exact amount of fidyah',
                                       'It shows bodily hardship alters ritual form '
                                           'without erasing accountability',
                                       'It requires pregnant women to pay fidyah',
                                   ],
                        'correct_index': 2,
                        'explanation': 'Verse 4:43 permits tayammum during illness or '
                                           "travel, illustrating a broader Qur'anic "
                                           'pattern of accommodating hardship.',
                        'section': "Qur'anic foundations for travel, illness, and "
                                       'compensation',
                        'difficulty': 'medium',
                    },
                    {
                        'text': "In the Shafi'i and Hanbali schools, what does a "
                                    'breastfeeding mother owe if she breaks her fast '
                                    'solely out of fear for her child?',
                        'options': [
                                       'Fidyah alone',
                                       'Qada alone',
                                       'Nothing at all',
                                       'Both qada and fidyah',
                                   ],
                        'correct_index': 3,
                        'explanation': "Shafi'is and Hanbalis require both qada and "
                                           'fidyah when fear is solely for the child, '
                                           'unlike Hanafis who require qada only.',
                        'section': 'Categories of exemption and Sunni school '
                                       'differences',
                        'difficulty': 'medium',
                    },
                    {
                        'text': 'A construction worker in extreme summer heat cannot '
                                    'shift his hours and begins fasting, then feels close '
                                    'to collapsing. What should he do?',
                        'options': [
                                       'Continue fasting until sunset regardless of '
                                           'danger',
                                       'Break the fast to protect his health and '
                                           'perform qada later',
                                       'Pay fidyah immediately and never make up the '
                                           'day',
                                       'Skip suhur the next day to compensate',
                                   ],
                        'correct_index': 1,
                        'explanation': 'When genuine danger of collapse arises, he '
                                           'may break the fast and make it up later; '
                                           'fidyah applies only to permanent incapacity.',
                        'section': 'Medical realities, arduous work, and pastoral care',
                        'difficulty': 'hard',
                    },
                    {
                        'text': "Which Qur'anic passage is cited for narrowing fidyah "
                                    'to those permanently unable to fast?',
                        'options': [
                                       'Surah al-Baqarah (2:184-185)',
                                       'Surah al-Baqarah (2:196)',
                                       'Surah al-Nisa (4:43)',
                                       'Surah al-Fatihah (1:1-7)',
                                   ],
                        'correct_index': 0,
                        'explanation': 'Surah al-Baqarah 2:185 narrows the fidyah '
                                           'concession introduced in 2:184; the other '
                                           'verses address pilgrimage rites, tayammum, '
                                           'and opening prayer.',
                        'section': "Qur'anic foundations for travel, illness, and "
                                       'compensation',
                        'difficulty': 'medium',
                    },
                ],
    },

    'Itikaf': {
        'one_line': "Itikaf is a disciplined mosque retreat during Ramadan's final "
                        'ten nights that replaces worldly distraction with focused '
                        'worship and spiritual renewal.',
        'objectives': [
                          'Define itikaf and explain its legal classification and '
                              'primary timing during the last ten nights of Ramadan.',
                          "Cite the Qur'anic basis in Surah al-Baqarah 2:187 and the "
                              "Prophet's ﷺ consistent practice from authentic hadith.",
                          'Identify the core conditions, permitted exits, and '
                              "scholarly differences regarding women's itikaf across the "
                              'four Sunni schools.',
                          'Distinguish genuine, structured worship during itikaf from '
                              'treating the retreat as a passive escape from daily '
                              'responsibilities.',
                      ],
        'hook': 'Imagine stepping through the mosque doors just before sunset on the '
                    'twentieth of Ramadan, leaving your phone silenced and your errands '
                    'behind for ten full days. What transforms a quiet stay inside four '
                    'walls into a life-changing act of devotion rather than an idle break '
                    'from routine?',
        'beats': [
                     [
                         'The Meaning and Timing of Itikaf',
                         '**Itikaf** is the deliberate seclusion of a Muslim inside a '
                             'mosque for the purpose of worship, cutting off ordinary '
                             'worldly distractions to devote heart and body to Allah. In '
                             'Arabic, the word denotes clinging to a place and remaining '
                             'there; in Islamic law, it refers to staying within a mosque '
                             'with a specific intention of nearness to Allah. In the '
                             'Sunni legal tradition, it is classified as a confirmed '
                             "sunnah of sufficiency (sunnah mu'akkadah ala al-kifayah) "
                             'for the community during Ramadan, meaning that if some '
                             'Muslims in a locality observe it, the communal duty is '
                             'fulfilled.\n'
                             '\n'
                             'Although a Muslim may observe itikaf at any time of year as '
                             'a voluntary act, its primary and most emphasized season is '
                             'the last ten nights of Ramadan. A person enters the mosque '
                             'before sunset on the twentieth of Ramadan and remains until '
                             'the sighting of the Shawwal crescent, marking the end of '
                             'the month.\n'
                             '\n'
                             'These final ten days carry special weight because they '
                             "house Laylat al-Qadr, the Night of Decree, which the Qur'an "
                             'describes as better than a thousand months. By stepping '
                             'into the mosque for this retreat, the believer temporarily '
                             'sets aside commerce, social chatter, and daily errands. The '
                             'goal is not mere physical isolation, but creating an '
                             "environment where prayer, Qur'an recitation, supplication, "
                             'and quiet reflection fill the hours without interruption.',
                     ],
                     [
                         "Qur'anic Grounding and Prophetic Practice",
                         "The Qur'an anchors itikaf directly in the legislation of "
                             'Ramadan. In Surah al-Baqarah (2:187), Allah forbids marital '
                             'intimacy while worshippers are in retreat: "And do not have '
                             'relations with them as long as you are staying for worship '
                             'in the mosques." This verse establishes both the mosque as '
                             'the proper setting and the boundary of physical restraint '
                             'during the retreat.\n'
                             '\n'
                             'The Prophet Muhammad ﷺ practiced itikaf consistently in '
                             'Medina. According to Aishah, reported in Sahih al-Bukhari '
                             '(2025) and Sahih Muslim (1172), the Prophet ﷺ used to '
                             'observe itikaf during the last ten days of Ramadan until '
                             'Allah took his soul, and his wives continued the practice '
                             'after him. In another narration, he initially sought Laylat '
                             'al-Qadr in the first and middle ten nights before being '
                             'shown it lay in the final ten.\n'
                             '\n'
                             'Additional narrations in Sahih Muslim (1171 and 1173) '
                             'record that he once missed his Ramadan retreat and made it '
                             'up by observing ten days in Shawwal, and that in his final '
                             'year he extended his retreat to twenty days. Inside the '
                             "Prophet's Mosque in Medina, a small tent or partitioned "
                             'area was pitched for him so he could pray, recite, and '
                             'remain undisturbed. His steadfastness shows that itikaf was '
                             'not an occasional austerity, but a regular anchor of his '
                             'prophetic routine.',
                     ],
                     [
                         "Conditions, Boundaries, and Women's Retreat",
                         'Jurists outline clear conditions for a valid **itikaf**. '
                             'The person must be a Muslim, of sound mind, and in a state '
                             'of major ritual purity—free from janabah, menstruation, and '
                             'postnatal bleeding. The worshipper must also form a clear '
                             "intention (niyyah) to observe itikaf for Allah's sake, and "
                             'the retreat must take place inside a mosque. In most '
                             'schools, the mosque should be one where the five daily '
                             'congregational prayers are held.\n'
                             '\n'
                             'Once inside, the mutakif—the one observing itikaf—may not '
                             'leave the mosque grounds except for genuine human or '
                             'religious necessity. Permitted exits include using the '
                             'restroom, performing wudu or ghusl when not available '
                             'inside, or fetching food and drink if no one can bring '
                             'them. Leaving for work, visiting friends, or strolling '
                             'breaks the retreat, though brief, accidental steps outside '
                             'are excused in most schools.\n'
                             '\n'
                             'The four Sunni schools differ on where women may observe '
                             'itikaf. The Hanafi school permits a woman to observe itikaf '
                             'in her designated prayer space at home (masjid baytiha), '
                             'considering it safer and more modest. By contrast, the '
                             "Maliki, Shafi'i, and Hanbali schools require a public "
                             'mosque for both men and women, citing Surah al-Baqarah '
                             "(2:187) and the practice of the Prophet's wives, who "
                             'pitched tents inside the mosque in Medina.',
                     ],
                     [
                         'Worship Over Escape: Living the Retreat',
                         'A common misconception treats itikaf as a ten-day vacation '
                             'from worldly duties—a chance to sleep late, scroll on a '
                             'phone, or socialize in the mosque courtyard. In reality, '
                             'itikaf is a disciplined act of worship, not an escape from '
                             'responsibility. A Muslim with dependents must ensure their '
                             "family's financial and practical needs are covered before "
                             'entering the mosque, and no one should abandon urgent '
                             'obligations to pursue a voluntary retreat.\n'
                             '\n'
                             'Inside the mosque, the focus is deliberate engagement with '
                             'Allah. The worshipper fills the day and night with '
                             "voluntary prayers, reciting and pondering the Qur'an, "
                             'making istighfar, and sending blessings upon the Prophet ﷺ. '
                             'Simple, consistent routines—such as reading a set portion '
                             "of Qur'an after each prayer—keep the hours structured. Idle "
                             'talk, arguments, and unnecessary phone use erode the spirit '
                             'of seclusion, even if they do not technically invalidate '
                             'the legal state.\n'
                             '\n'
                             'When the retreat ends at sunset on the last day of Ramadan, '
                             'the goal is not merely to have completed ten days inside '
                             'four walls. Rather, the believer emerges with a steadier '
                             'tongue, a calmer heart, and a renewed habit of turning to '
                             'Allah amid ordinary life. Even those who cannot observe all '
                             'ten days can taste this spirit by spending a single night '
                             'or a few intentional hours in the mosque.',
                     ],
                 ],
        'text': [
                    'أُحِلَّ لَكُمۡ لَيۡلَةَ ٱلصِّيَامِ ٱلرَّفَثُ إِلَىٰ '
                        'نِسَآئِكُمۡۚ هُنَّ لِبَاسٞ لَّكُمۡ وَأَنتُمۡ لِبَاسٞ لَّهُنَّۗ '
                        'عَلِمَ ٱللَّهُ أَنَّكُمۡ كُنتُمۡ تَخۡتَانُونَ أَنفُسَكُمۡ '
                        'فَتَابَ عَلَيۡكُمۡ وَعَفَا عَنكُمۡۖ فَٱلۡـَٰٔنَ بَٰشِرُوهُنَّ '
                        'وَٱبۡتَغُواْ مَا كَتَبَ ٱللَّهُ لَكُمۡۚ وَكُلُواْ وَٱشۡرَبُواْ '
                        'حَتَّىٰ يَتَبَيَّنَ لَكُمُ ٱلۡخَيۡطُ ٱلۡأَبۡيَضُ مِنَ ٱلۡخَيۡطِ '
                        'ٱلۡأَسۡوَدِ مِنَ ٱلۡفَجۡرِۖ ثُمَّ أَتِمُّواْ ٱلصِّيَامَ إِلَى '
                        'ٱلَّيۡلِۚ وَلَا تُبَٰشِرُوهُنَّ وَأَنتُمۡ عَٰكِفُونَ فِي '
                        'ٱلۡمَسَٰجِدِۗ تِلۡكَ حُدُودُ ٱللَّهِ فَلَا تَقۡرَبُوهَاۗ '
                        'كَذَٰلِكَ يُبَيِّنُ ٱللَّهُ ءَايَٰتِهِۦ لِلنَّاسِ لَعَلَّهُمۡ '
                        'يَتَّقُونَ',
                    'It has been made permissible for you the night preceding fasting '
                        'to go to your wives [for sexual relations]. They are clothing '
                        'for you and you are clothing for them. Allah knows that you used '
                        'to deceive yourselves, so He accepted your repentance and '
                        'forgave you. So now, have relations with them and seek that '
                        'which Allah has decreed for you. And eat and drink until the '
                        'white thread of dawn becomes distinct to you from the black '
                        'thread [of night]. Then complete the fast until the sunset. And '
                        'do not have relations with them as long as you are staying for '
                        'worship in the mosques. These are the limits [set by] Allah, so '
                        'do not approach them. Thus does Allah make clear His ordinances '
                        'to the people that they may become righteous',
                    '2:187',
                    'Notice how the verse directly links itikaf to the mosque as its '
                        'proper setting and establishes clear physical boundaries for the '
                        'worshipper.',
                ],
        'hadith': [
                      'The Prophet ﷺ used to practice itikaf during the last ten days '
                          'of Ramadan until Allah took his soul, and his wives practiced '
                          'itikaf after him.',
                      'Sahih al-Bukhari 2025; Sahih Muslim 1172',
                      'H — sahih',
                  ],
        'turn': 'This lesson asks you to view itikaf not as an austere withdrawal '
                    'from life, but as an intentional reset of your priorities. Whether '
                    'you observe all ten nights or spend a single evening in focused '
                    'devotion, commit to clearing away idle chatter and digital noise so '
                    "your heart can reconnect with Allah through prayer, Qur'an, and "
                    'quiet reflection.',
        'slip': 'Many people assume itikaf is a ten-day vacation where one can sleep '
                    'late, scroll through social media, or socialize in the courtyard. In '
                    'reality, it is a disciplined act of worship. A Muslim must first '
                    'fulfill family and financial duties before entering, and idle '
                    'distractions erode the spirit of seclusion.',
        'practice': 'Set aside two uninterrupted hours in your local mosque this week '
                        "with your phone turned off, dedicating the time solely to Qur'an "
                        'recitation, voluntary prayer, and quiet supplication.',
        'recap': [
                     'Itikaf is deliberate mosque seclusion for worship, especially '
                         "in Ramadan's last ten nights.",
                     'Surah al-Baqarah 2:187 and authentic hadith anchor itikaf in '
                         'Prophetic practice.',
                     'Valid itikaf requires Islam, sanity, major ritual purity, '
                         'intention, and a mosque.',
                     'Schools differ on whether women must use a public mosque or '
                         'home prayer space.',
                     'True itikaf prioritizes structured worship over idle '
                         'socializing or escaping responsibilities.',
                 ],
        'check': [
                     [
                         'When does the primary Ramadan itikaf begin and end?',
                         'It begins before sunset on the twentieth of Ramadan and '
                             'concludes with the sighting of the Shawwal crescent, '
                             'marking the end of the month.',
                     ],
                     [
                         'What are the permitted reasons for a mutakif to leave the '
                             'mosque?',
                         'A worshipper may exit only for genuine human or religious '
                             'necessity, such as using the restroom, performing wudu or '
                             'ghusl, or fetching food if needed.',
                     ],
                     [
                         "How do the four Sunni schools differ on women's itikaf?",
                         'The Hanafi school permits women to observe itikaf in their '
                             "designated home prayer space, whereas the Maliki, Shafi'i, "
                             'and Hanbali schools require a public mosque.',
                     ],
                 ],
        'key_terms': [
                         [
                             'Itikaf',
                             'Deliberate seclusion inside a mosque with the intention '
                                 'of drawing near to Allah through worship.',
                         ],
                         [
                             'Mutakif',
                             'A Muslim who is actively observing the state of itikaf '
                                 'inside a mosque.',
                         ],
                         [
                             "Sunnah mu'akkadah ala al-kifayah",
                             'A confirmed communal sunnah; if some Muslims in a '
                                 "locality observe it, the community's duty is fulfilled.",
                         ],
                         [
                             'Laylat al-Qadr',
                             "The Night of Decree in Ramadan's last ten nights, "
                                 "described in the Qur'an as better than a thousand "
                                 'months.',
                         ],
                         [
                             'Masjid baytiha',
                             "A woman's designated prayer area within her home, "
                                 'permitted for itikaf in the Hanafi school.',
                         ],
                     ],
        'sources': [
                       {
                           'citation': "Qur'an 2:187",
                           'kind': 'quran',
                           'grade': 'quran',
                           'url': '',
                           'note': 'Establishes the mosque setting and physical '
                                       'boundaries of itikaf.',
                       },
                       {
                           'citation': 'Sahih al-Bukhari 2025',
                           'kind': 'hadith',
                           'grade': 'sahih',
                           'url': '',
                           'note': "Records the Prophet's ﷺ consistent Ramadan itikaf "
                                       "and his wives' practice.",
                       },
                       {
                           'citation': 'Sahih Muslim 1171-1173',
                           'kind': 'hadith',
                           'grade': 'sahih',
                           'url': '',
                           'note': 'Details his Shawwal makeup retreat and twenty-day '
                                       'final-year itikaf.',
                       },
                   ],
        'quiz': [
                    {
                        'text': 'What is the legal classification of itikaf during '
                                    'the last ten nights of Ramadan in the Sunni '
                                    'tradition?',
                        'options': [
                                       'An individual obligation on every adult Muslim',
                                       'A confirmed communal sunnah (sunnah '
                                           "mu'akkadah ala al-kifayah)",
                                       'A disliked innovation unless done in Medina',
                                       'A strictly mandatory pillar of fasting',
                                   ],
                        'correct_index': 1,
                        'explanation': 'It is a confirmed sunnah of sufficiency; when '
                                           'some locals observe it, the communal duty is '
                                           'fulfilled, unlike individual obligations.',
                        'section': 'The Meaning and Timing of Itikaf',
                        'difficulty': 'easy',
                    },
                    {
                        'text': "Which Qur'anic verse directly mentions staying for "
                                    'worship in the mosques and forbids marital intimacy '
                                    'during it?',
                        'options': [
                                       'Surah al-Baqarah 2:187',
                                       'Surah al-Baqarah 2:183',
                                       'Surah al-Qadr 97:1',
                                       'Surah al-Mulk 67:2',
                                   ],
                        'correct_index': 0,
                        'explanation': 'Surah al-Baqarah 2:187 explicitly anchors '
                                           'itikaf in the mosques and sets the boundary '
                                           'of physical restraint during retreat.',
                        'section': "Qur'anic Grounding and Prophetic Practice",
                        'difficulty': 'easy',
                    },
                    {
                        'text': 'Why did the Prophet ﷺ extend his itikaf to twenty '
                                    'days in his final year?',
                        'options': [
                                       'To avoid returning home before Eid',
                                       "Because he had missed the previous year's "
                                           'retreat',
                                       'As part of his steadfast devotion at the end '
                                           'of his life',
                                       'To teach that ten days is no longer valid',
                                   ],
                        'correct_index': 2,
                        'explanation': 'Sahih Muslim 1173 records his twenty-day '
                                           'retreat in his final year, reflecting his '
                                           'deep devotion rather than invalidating the '
                                           'standard ten days.',
                        'section': "Qur'anic Grounding and Prophetic Practice",
                        'difficulty': 'medium',
                    },
                    {
                        'text': "Which of the following would break a person's itikaf?",
                        'options': [
                                       'Stepping out briefly to use the restroom',
                                       'Leaving the mosque to visit friends or stroll',
                                       'Accidently taking a single step outside the '
                                           'boundary',
                                       'Fetching food when no one else can bring it',
                                   ],
                        'correct_index': 1,
                        'explanation': 'Leaving for non-essential reasons like '
                                           'visiting friends or strolling breaks the '
                                           'retreat, whereas genuine necessities and '
                                           'accidental steps are excused.',
                        'section': "Conditions, Boundaries, and Women's Retreat",
                        'difficulty': 'medium',
                    },
                    {
                        'text': 'A father wants to observe ten days of itikaf, but '
                                    'his family has no groceries or money arranged for '
                                    'the week. What should he do?',
                        'options': [
                                       'Enter the mosque anyway and trust that '
                                           'neighbors will help',
                                       "Ensure his family's practical and financial "
                                           'needs are covered before starting',
                                       'Observe itikaf while working his full-time '
                                           'job outside',
                                       'Skip Ramadan fasting to focus on itikaf',
                                   ],
                        'correct_index': 1,
                        'explanation': 'Itikaf is not an escape from responsibility; '
                                           'a Muslim with dependents must secure their '
                                           'needs before beginning a voluntary retreat.',
                        'section': 'Worship Over Escape: Living the Retreat',
                        'difficulty': 'hard',
                    },
                    {
                        'text': 'Which collection and narration number reports that '
                                    "the Prophet's ﷺ wives continued observing itikaf "
                                    'after his passing?',
                        'options': [
                                       'Sahih al-Bukhari 2025 and Sahih Muslim 1172',
                                       'Sunan Abi Dawud 101 only',
                                       'Sahih Muslim 1171 only',
                                       'Surah al-Baqarah 2:187',
                                   ],
                        'correct_index': 0,
                        'explanation': "Aishah's narration in Sahih al-Bukhari 2025 "
                                           'and Sahih Muslim 1172 explicitly records both '
                                           "his practice and his wives' continuation "
                                           'afterward.',
                        'section': "Qur'anic Grounding and Prophetic Practice",
                        'difficulty': 'medium',
                    },
                ],
    },

    'Laylat al-Qadr': {
        'one_line': "Laylat al-Qadr is Ramadan's hidden night of unmatched worship, "
                        'sought across the last ten nights through sincere prayer and '
                        'pardon.',
        'objectives': [
                          "Explain the dual meaning of qadr and the Qur'an's "
                              'revelation on this night.',
                          'Cite Surah al-Qadr and Prophetic hadiths establishing the '
                              "night's reward and timing.",
                          'Recite and apply the Prophetic supplication for pardon '
                              'taught to Aisha.',
                          'Distinguish retrospective signs from date-fixing and '
                              'superstitious methods.',
                      ],
        'hook': 'Imagine standing in quiet prayer for a single night whose spiritual '
                    'weight outweighs more than eighty-three years of ordinary worship. '
                    'Yet its exact date is deliberately hidden from you. Why would Allah '
                    'conceal the greatest night of the year, and how should a believer '
                    'prepare to meet it?',
        'beats': [
                     [
                         'The Night of Decree in Ramadan',
                         '**Laylat al-Qadr**, the Night of Decree, is the single most '
                             'sacred night of the Islamic calendar, occurring within the '
                             'month of Ramadan. The Arabic word *qadr* carries two '
                             'complementary meanings: immense honour and measure or '
                             'decree. In Sunni scholarship, both senses apply. The night '
                             'possesses unmatched honour, and on it Allah decrees the '
                             'affairs of the coming year—life, sustenance, and events—by '
                             'His wisdom, as He wills. Because of this, the night stands '
                             'apart from every other night of the year.\n'
                             '\n'
                             "Its centrality is inseparable from the Qur'an itself. In "
                             'Surah al-Baqarah (2:185), Allah states that Ramadan is the '
                             "month in which the Qur'an was sent down as guidance for "
                             'humanity and clear proofs of guidance and the criterion. '
                             "Scholars explain that the Qur'an was sent down in its "
                             'entirety from the Preserved Tablet (*al-Lawh al-Mahfuz*) to '
                             'the lowest heaven on Laylat al-Qadr, before being revealed '
                             'piecemeal to the Prophet Muhammad ﷺ over twenty-three '
                             'years.\n'
                             '\n'
                             'For Muslims, this means Ramadan is not merely a month of '
                             'daytime fasting from food and drink. It is an annual return '
                             'to the night when revelation entered human history. Seeking '
                             "Laylat al-Qadr is therefore an act of aligning one's "
                             "worship, repentance, and attention with the moment Allah's "
                             'final guidance was dispatched to humankind, offering a '
                             'yearly opportunity for spiritual renewal and forgiveness.',
                     ],
                     [
                         "Surah al-Qadr and the Prophet's Practice",
                         "The primary Qur'anic evidence for the night is Surah "
                             'al-Qadr (97:1-5). Allah declares: "Indeed, We sent it down '
                             'during the Night of Decree. And what can make you know what '
                             'the Night of Decree is? The Night of Decree is better than '
                             'a thousand months." A thousand months equals more than '
                             'eighty-three years—longer than an ordinary human lifetime. '
                             'Worship performed sincerely on this single night surpasses '
                             'a lifetime of worship without it.\n'
                             '\n'
                             'The surah continues: "The angels and the Spirit [Jibril] '
                             'descend therein by permission of their Lord for every '
                             'matter. Peace it is until the emergence of dawn." The '
                             'descent of Jibril and the angels fills the earth with '
                             'mercy, tranquillity, and divine blessing, while the word '
                             '*salam* (peace) indicates safety from harm and spiritual '
                             'serenity for believers who stand in prayer until fajr. This '
                             'peace extends from sunset until the first light of dawn '
                             'breaks.\n'
                             '\n'
                             'The Prophetic Sunnah reinforces this urgency. In Sahih '
                             'al-Bukhari (2017), the Prophet ﷺ instructed his companions '
                             'to seek Laylat al-Qadr in the odd nights of the last ten '
                             'nights of Ramadan. Similarly, Sahih Muslim (760) records '
                             'that anyone who stands in prayer on Laylat al-Qadr out of '
                             'faith and seeking reward will have his previous sins '
                             "forgiven. Together, the Qur'an and hadith establish both "
                             'the unmatched value of the night and the reward attached to '
                             'it.',
                     ],
                     [
                         'When to Seek It and What to Say',
                         'Because the exact date is concealed, the Prophet ﷺ directed '
                             'the community to concentrate their efforts on the **last '
                             'ten nights** of Ramadan, and specifically on the '
                             'odd-numbered nights: the twenty-first, twenty-third, '
                             'twenty-fifth, twenty-seventh, and twenty-ninth. In '
                             'practice, a Muslim who prays and makes supplication across '
                             'all ten nights ensures that Laylat al-Qadr is not missed, '
                             'regardless of local moon-sighting differences or whether a '
                             'particular region begins Ramadan a day earlier or later.\n'
                             '\n'
                             'The most direct guidance on what to say on this night comes '
                             'from Aisha, the wife of the Prophet ﷺ. She asked him: "O '
                             'Messenger of Allah, if I know which night is Laylat '
                             'al-Qadr, what should I say?" He replied: *"Allahumma innaka '
                             '\'afuwwun tuhibb al-\'afwa fa\'fu \'anni"*—"O Allah, You are '
                             'Pardoning and love pardon, so pardon me" (Jami\' at-Tirmidhi '
                             '3513, graded sahih).\n'
                             '\n'
                             'Notice the precision of the wording. The Prophet ﷺ did not '
                             'teach a complex litany or a request for worldly status. He '
                             "taught a plea for *'afw*—pardon that erases sin completely, "
                             'leaving no trace or blame. Alongside this supplication, '
                             "believers are encouraged to recite the Qur'an, perform "
                             '*qiyam al-layl* (night prayer), give charity, and engage in '
                             'quiet reflection rather than treating the night as a social '
                             'gathering. Consistency across the ten nights matters more '
                             'than a single burst of emotion.',
                     ],
                     [
                         'Signs, Date-Fixing, and Avoiding Superstition',
                         'Several hadiths describe **signs after the night** has '
                             'passed—most notably that the sun rises the following '
                             'morning looking pale and without harsh, blinding rays, and '
                             'that the night itself feels calm, neither overly hot nor '
                             'overly cold. These signs are retrospective observations, '
                             'not a checklist to predict the night in advance. By the '
                             'time the morning sun appears, the night of worship has '
                             'already concluded.\n'
                             '\n'
                             'A widespread misconception is **date-fixing**: treating the '
                             'twenty-seventh night of Ramadan as Laylat al-Qadr with '
                             'absolute certainty. While many companions and scholars '
                             'considered the twenty-seventh night the most likely '
                             'candidate, the Prophet ﷺ never restricted it to that date. '
                             'Fixing the night to a single evening leads people to '
                             'neglect the other odd and even nights of the final ten '
                             'days, which defeats the very purpose of concealing the '
                             'date.\n'
                             '\n'
                             'Equally important is avoiding **astrology** and '
                             'superstitious calculations. Some popular traditions claim '
                             'to determine Laylat al-Qadr by the day of the week on which '
                             'Ramadan begins or by reading patterns in the sky. Sunni '
                             'scholarship rejects such methods as unfounded. Laylat '
                             'al-Qadr is sought through obedience, prayer, and sincere '
                             'repentance across the last ten nights—not through '
                             'horoscopes, omens, or mathematical guesswork, which '
                             'distract from the humility the night demands.',
                     ],
                 ],
        'text': [
                    'لَيۡلَةُ ٱلۡقَدۡرِ خَيۡرٞ مِّنۡ أَلۡفِ شَهۡرٖ',
                    'The Night of Decree is better than a thousand months',
                    '97:3',
                    "Notice the Qur'an's phrasing: it is not merely equal to a "
                        'thousand months, but better than them, placing one sincere night '
                        'above an entire human lifetime.',
                ],
        'hadith': [
                      'Aisha asked: O Messenger of Allah, if I know which night is '
                          'Laylat al-Qadr, what should I say? He replied: Say, O Allah, '
                          'You are Pardoning and love pardon, so pardon me.',
                      "Jami' at-Tirmidhi 3513",
                      'H — sahih',
                  ],
        'turn': 'Concealing Laylat al-Qadr is a mercy that invites sustained devotion '
                    'rather than a single night of spiritual performance. Instead of '
                    'guessing a date, you are called to treat every night of the final '
                    'ten days as a potential meeting with divine decree. Keep your '
                    'worship steady, quiet, and centered on repentance, asking Allah for '
                    'complete pardon rather than worldly display.',
        'slip': 'Many Muslims treat the twenty-seventh night of Ramadan as Laylat '
                    'al-Qadr with certainty, crowding mosques on one evening and '
                    'neglecting the rest. While several companions favored the '
                    'twenty-seventh, Sahih al-Bukhari (2017) records the Prophet '
                    'commanding believers to seek it across all odd nights of the last '
                    'ten. Fixing one date defeats the wisdom of keeping it hidden.',
        'practice': 'During the next ten nights of Ramadan, set aside twenty quiet '
                        "minutes before dawn to pray two rak'ahs and repeat the Prophetic "
                        'supplication for pardon.',
        'recap': [
                     "Laylat al-Qadr marks the Qur'an's descent and annual divine "
                         'decree.',
                     'Worship on this single night surpasses eighty-three years of '
                         'devotion.',
                     'Seek it across the last ten nights, especially odd nights.',
                     "Ask Allah for complete pardon using the du'a taught to Aisha.",
                     'Avoid date-fixing and astrology; signs appear only after dawn.',
                 ],
        'check': [
                     [
                         'Why is Laylat al-Qadr called the Night of Decree?',
                         'The word qadr means both immense honour and measure or '
                             "decree, because Allah decrees the coming year's affairs and "
                             "sent down the Qur'an on this night.",
                     ],
                     [
                         'What did the Prophet teach Aisha to say on Laylat al-Qadr?',
                         "He taught her to say: Allahumma innaka 'afuwwun tuhibb "
                             "al-'afwa fa'fu 'anni, asking Allah for complete pardon that "
                             'erases sin without trace.',
                     ],
                     [
                         'Why should Muslims avoid fixing Laylat al-Qadr to the '
                             'twenty-seventh night?',
                         'Although the twenty-seventh is likely, the Prophet never '
                             'restricted it there; fixing one date leads people to '
                             'neglect the remaining odd and even nights.',
                     ],
                 ],
        'key_terms': [
                         [
                             'Laylat al-Qadr',
                             'The Night of Decree in the last ten nights of Ramadan, '
                                 'better than a thousand months.',
                         ],
                         [
                             'Qadr',
                             'An Arabic term carrying the dual meanings of immense '
                                 'honour and divine measure or decree.',
                         ],
                         [
                             'Al-Lawh al-Mahfuz',
                             "The Preserved Tablet from which the Qur'an was sent "
                                 'down to the lowest heaven.',
                         ],
                         [
                             'Salam',
                             'Peace, safety from harm, and spiritual serenity that '
                                 'lasts from sunset until dawn.',
                         ],
                         [
                             "'Afw",
                             'Complete divine pardon that erases sin entirely, '
                                 'leaving no trace or blame.',
                         ],
                     ],
        'sources': [
                       {
                           'citation': "Qur'an 97:1-5",
                           'kind': 'quran',
                           'grade': 'quran',
                           'url': '',
                           'note': "Establishes the Qur'an's descent, angelic "
                                       'presence, and unmatched value.',
                       },
                       {
                           'citation': "Qur'an 2:185",
                           'kind': 'quran',
                           'grade': 'quran',
                           'url': '',
                           'note': "Identifies Ramadan as the month the Qur'an was "
                                       'sent down.',
                       },
                       {
                           'citation': 'Sahih al-Bukhari 2017',
                           'kind': 'hadith',
                           'grade': 'sahih',
                           'url': '',
                           'note': 'Commands seeking Laylat al-Qadr in the odd nights.',
                       },
                       {
                           'citation': 'Sahih Muslim 760',
                           'kind': 'hadith',
                           'grade': 'sahih',
                           'url': '',
                           'note': 'Promises forgiveness of past sins for standing in '
                                       'prayer.',
                       },
                       {
                           'citation': "Jami' at-Tirmidhi 3513",
                           'kind': 'hadith',
                           'grade': 'sahih',
                           'url': '',
                           'note': 'Records the Prophetic supplication for pardon '
                                       'taught to Aisha.',
                       },
                   ],
        'quiz': [
                    {
                        'text': 'How does Surah al-Qadr (97:3) describe the spiritual '
                                    'value of Laylat al-Qadr?',
                        'options': [
                                       'Equal to seventy years of fasting',
                                       'Better than a thousand months',
                                       'Equivalent to ten Hajj pilgrimages',
                                       'Greater than every Friday combined',
                                   ],
                        'correct_index': 1,
                        'explanation': 'Surah al-Qadr explicitly states it is better '
                                           'than a thousand months; the other options are '
                                           'fabricated comparisons.',
                        'section': "Surah al-Qadr and the Prophet's Practice",
                        'difficulty': 'easy',
                    },
                    {
                        'text': "What does the word 'afw mean in the supplication "
                                    'taught to Aisha?',
                        'options': [
                                       'Increased worldly provision',
                                       'Protection from physical illness',
                                       'Pardon that erases sin completely',
                                       'Higher status among scholars',
                                   ],
                        'correct_index': 2,
                        'explanation': "'Afw means complete pardon that leaves no "
                                           'trace of blame, whereas the other options '
                                           'describe worldly or unrelated requests.',
                        'section': 'When to Seek It and What to Say',
                        'difficulty': 'easy',
                    },
                    {
                        'text': "Why do scholars emphasize that the Qur'an was sent "
                                    'down on Laylat al-Qadr before its twenty-three-year '
                                    'revelation?',
                        'options': [
                                       'It was sent to the lowest heaven in full on '
                                           'that night',
                                       'It was written in Arabic only after the Hijrah',
                                       'It was revealed exclusively to angels without '
                                           'human involvement',
                                       'It was recited by all companions on the first '
                                           'Ramadan',
                                   ],
                        'correct_index': 0,
                        'explanation': "Scholars explain the Qur'an descended in full "
                                           'from al-Lawh al-Mahfuz to the lowest heaven '
                                           'on Laylat al-Qadr before piecemeal '
                                           'revelation.',
                        'section': 'The Night of Decree in Ramadan',
                        'difficulty': 'medium',
                    },
                    {
                        'text': 'Why are the reported signs of Laylat al-Qadr, such '
                                    'as a pale morning sun, unhelpful for predicting the '
                                    'night?',
                        'options': [
                                       'They only appear in Mecca and Medina',
                                       'They are retrospective observations seen '
                                           'after the night ends',
                                       'They require astronomical instruments to detect',
                                       'They occur only on the twenty-ninth night',
                                   ],
                        'correct_index': 1,
                        'explanation': 'The morning sun rises after the night of '
                                           'worship has already concluded, making these '
                                           'signs retrospective rather than predictive.',
                        'section': 'Signs, Date-Fixing, and Avoiding Superstition',
                        'difficulty': 'medium',
                    },
                    {
                        'text': 'A local community announces with certainty that '
                                    'Laylat al-Qadr falls on the twenty-seventh night '
                                    'based on the weekday Ramadan began. What is the '
                                    'soundest response?',
                        'options': [
                                       'Follow the calculation and rest on the other '
                                           'nights',
                                       'Reject the twenty-seventh night completely',
                                       'Avoid astrology and seek the night across all '
                                           'ten nights',
                                       'Fast extra days to compensate for the '
                                           'uncertainty',
                                   ],
                        'correct_index': 2,
                        'explanation': 'Sunni scholarship rejects weekday-based '
                                           'astrology and date-fixing, directing '
                                           'believers to seek the night across the last '
                                           'ten nights.',
                        'section': 'Signs, Date-Fixing, and Avoiding Superstition',
                        'difficulty': 'hard',
                    },
                    {
                        'text': "Which hadith collection records the Prophet's "
                                    'command to seek Laylat al-Qadr in the odd nights of '
                                    'the last ten nights?',
                        'options': [
                                       'Sahih al-Bukhari 2017',
                                       'Sunan Abi Dawud 1400',
                                       'Muwatta Malik 300',
                                       'Musnad Ahmad 500',
                                   ],
                        'correct_index': 0,
                        'explanation': 'Sahih al-Bukhari 2017 records the command to '
                                           'seek Laylat al-Qadr in the odd nights; the '
                                           'other citations are not from this lesson.',
                        'section': "Surah al-Qadr and the Prophet's Practice",
                        'difficulty': 'medium',
                    },
                ],
    },

}

# END
