"""Level 1 lesson packs, part C (lessons 14-18).

Misconceptions, halal and haram, Ramadan and the two Eids. Each pack has
its own opening, four substantive sections, a verse, a hadith, key terms,
structured sources and six quiz items.
"""

PACKS = {

    'Common misconceptions': {
        'one_line': 'Five claims people repeat about Islam, and what the '
                    'sources actually say.',
        'objectives': [
            'Identify five common misconceptions about Islam and where they come from.',
            'Answer each claim with a verse or an authentic hadith.',
            'Distinguish a failure of Muslims from a teaching of the religion.',
            'Explain why 2:256 is a legal principle rather than a slogan.',
        ],
        'hook': (
            "Every large religion collects misconceptions the way a coastline "
            "collects plastic. Some arrive from hostile polemic, some from a "
            "single Muslim behaving badly on television, and some from old "
            "arguments that were settled centuries ago. A learner should be "
            "able to say what the source says — and what it does not. This "
            "lesson takes five common claims and puts them beside the text."
        ),
        'beats': [
            ('“Islam was spread by the sword”', (
                "Empires expanded by conquest; faith did not. The early "
                "conquests created Muslim-ruled states, but conversion was "
                "slow and uneven for centuries. Egypt remained majority "
                "Christian for generations after the conquest; Indonesia, the "
                "largest Muslim country, received Islam through traders and "
                "scholars, not armies; West Africa through merchants and "
                "Sufi teachers.\\n\\n"
                "The Qur'an states the principle plainly: “There shall be no "
                "compulsion in religion. The right course has become clear "
                "from the wrong” (2:256). Fighting is permitted in defence of "
                "life and worship, with strict limits: “Fight in the way of "
                "Allah those who fight you, but do not transgress” (2:190). A "
                "sword can make a subject; it cannot make a conviction. The "
                "Qur'an treats faith as knowledge and assent, which is why "
                "forced conversion is incoherent on its own terms."
            )),
            ('“Islam oppresses women”', (
                "Some Muslim societies do oppress women, and some of that "
                "oppression is dressed in religious language. The question is "
                "whether the text commands it. The Qur'an makes affection and "
                "mercy the purpose of marriage (30:21), gives women rights of "
                "inheritance, property and consent, and commands kind "
                "treatment: “Live with them in kindness” (4:19). The Prophet "
                "ﷺ worked for Khadija, learned from Aisha, and said, “The best "
                "of you is the best to his family” (Sunan al-Tirmidhi 3895).\\n\\n"
                "Where custom contradicts the text, the custom is the problem. "
                "Forced marriage is invalid; honour killing is murder; "
                "denying girls education has no Qur'anic basis. A fair reading "
                "distinguishes the revealed standard from the patriarchal "
                "habits of particular cultures — including the habit of "
                "quoting a verse while ignoring its context."
            )),
            ('“All Muslims are Arabs”', (
                "Arabs are roughly one fifth of the world's Muslims. The "
                "largest populations are in Indonesia, Pakistan, India, "
                "Bangladesh and Nigeria. Arabic is the language of the Qur'an "
                "and prayer, not a condition of belonging. The Qur'an says: "
                "“O mankind, We created you from a male and a female and made "
                "you peoples and tribes that you may know one another. Indeed "
                "the most noble of you in the sight of Allah is the most "
                "righteous” (49:13).\\n\\n"
                "The Prophet ﷺ said in his farewell sermon that no Arab has "
                "superiority over a non-Arab except by taqwa. The ummah is a "
                "creed and a practice, not an ethnicity. The confusion arises "
                "because the first generation was Arab and because some "
                "Muslims confuse Arab custom with Islam; both are historical "
                "accidents, not the religion."
            )),
            ('“Islam and science are enemies”', (
                "The Qur'an repeatedly commands reflection on the heavens, the "
                "earth and the self (3:190–191), and the historical record "
                "shows what that produced: Ibn al-Haytham's optics, "
                "al-Khwarizmi's algebra, Ibn Sina's medicine, observatories "
                "and hospitals from Baghdad to Cordoba. The same civilisation "
                "that translated Greek philosophy into Arabic also criticised "
                "it.\\n\\n"
                "The Qur'an is not a science textbook, and treating it as one "
                "produces bad science and bad theology. The real conflict is "
                "not between Islam and inquiry but between inquiry and every "
                "kind of dogmatism, religious or secular. Muslim societies "
                "today have a science deficit for political and economic "
                "reasons, not because the revelation forbids experiment. A "
                "verse that says “travel through the earth and observe” "
                "(29:20) is an invitation, not a warning."
            )),
            ('“Jihad means holy war”', (
                "The root *j-h-d* means effort, exertion, struggle. The Qur'an "
                "uses it for striving against evil, against one's own "
                "inclination, and in battle: “And those who strive for Us — We "
                "will surely guide them to Our ways” (29:69). Fighting has its "
                "own word, *qital*, and its own strict rules: no killing of "
                "non-combatants, no destruction of crops or trees, no "
                "compulsion. The famous report calling the inner struggle "
                "“the greater jihad” is weak in its chain, but its meaning is "
                "supported by the Qur'an's emphasis on self-mastery.\\n\\n"
                "The confusion is political as well as linguistic. A word "
                "that covers study, patience, charity and defence cannot be "
                "translated by the single phrase “holy war” without falsifying "
                "it."
            )),
        ],
        'text': (
            'لَا إِكْرَاهَ فِي الدِّينِ ۖ قَد تَّبَيَّنَ الرُّشْدُ مِنَ الْغَيِّ',
            'There shall be no compulsion in [acceptance of] the religion. '
            'The right course has become clear from the wrong.',
            '2:256',
            "The verse grounds freedom of faith in clarity: the truth is "
            "distinct from error, so no one needs to be forced into it. "
            "Classical jurists read it as a limit on coercion in religion."
        ),
        'hadith': (
            'Religion is easy, and whoever overburdens himself in the religion '
            'will not be able to continue. So be moderate, give good tidings, '
            'and seek help in the morning, the evening and a portion of the '
            'night.',
            'Sahih al-Bukhari 39',
            'H — sahih',
        ),
        'turn': (
            "Take the misconception you have heard most often — from a "
            "colleague, a video or your own family — and write the strongest "
            "version of it in two sentences. Then write a reply of no more "
            "than 150 words using one verse and one hadith. The exercise is "
            "not to win an argument; it is to learn the difference between a "
            "claim that deserves a fact and a claim that deserves a "
            "distinction."
        ),
        'slip': (
            "**“All criticism of Islam is bad faith.”** Some is. Some is an "
            "accurate description of what Muslims do, mistaken for the "
            "religion. Some is a genuine textual disagreement that deserves a "
            "serious answer. The Muslim response is not denial but "
            "distinction: what does the source say, what do Muslims do, and "
            "what is the context? A religion confident in its sources can "
            "afford to make those distinctions."
        ),
        'practice': (
            "Keep a two-column page headed “claim” and “source”. For two "
            "weeks, log every generalisation about Islam you hear, including "
            "the ones you agree with. Check one claim a day against a verse, "
            "a hadith or a reliable history. At the end, choose the three "
            "claims you can now answer calmly."
        ),
        'recap': [
            'Conquests created states; conversion was slow and often peaceful.',
            'The Qur’an commands justice and kindness; custom can contradict both.',
            'Arabs are a minority of Muslims; taqwa is the only ranking.',
            'The Qur’an invites inquiry; the science deficit is political, not doctrinal.',
            'Jihad means struggle; qital means fighting, and both have rules.',
        ],
        'check': [
            ('Which verse forbids compulsion in religion, and what reason does it give?',
             'Qur’an 2:256: “There shall be no compulsion in religion. The '
             'right course has become clear from the wrong.”'),
            ('Why is “Islam was spread by the sword” historically inadequate?',
             'Because conquest and conversion are different processes: '
             'Indonesia and West Africa received Islam through trade and '
             'teaching, and non-Muslim communities survived for centuries '
             'under Muslim rule.'),
            ('What is the difference between jihad and qital?',
             'Jihad is striving or effort, including self-mastery and '
             'defence; qital is fighting, with strict rules and limits.'),
        ],
        'key_terms': [
            ('Orientalism', 'A tradition of Western scholarship on the East that has often served colonial interests.'),
            ('Jihad', 'Striving or exertion in the way of Allah, including inner struggle and defence.'),
            ('Qital', 'Fighting; the Qur’an permits it only under strict conditions.'),
            ('Ahl al-Dhimma', 'Protected non-Muslim citizens under classical Muslim rule.'),
        ],
        'sources': [
            {'citation': 'Qur’an 2:256', 'kind': 'quran', 'grade': 'quran',
             'note': 'No compulsion in religion.'},
            {'citation': 'Qur’an 2:190', 'kind': 'quran', 'grade': 'quran',
             'note': 'Fight those who fight you, without transgression.'},
            {'citation': 'Qur’an 49:13', 'kind': 'quran', 'grade': 'quran',
             'note': 'The only ranking is taqwa.'},
            {'citation': 'Sahih al-Bukhari 39', 'kind': 'hadith', 'grade': 'sahih',
             'note': 'Religion is ease; extremism does not last.'},
        ],
        'quiz': [
            {
                'text': 'Which verse states that there is no compulsion in religion?',
                'options': ['2:256', '2:190', '49:13', '29:69'],
                'correct_index': 0,
                'explanation': '2:256 grounds freedom of faith in the clarity of truth and error.',
                'section': '“Islam was spread by the sword”',
                'difficulty': 'easy',
            },
            {
                'text': 'The largest Muslim populations are found in…',
                'options': ['South and Southeast Asia', 'the Arabian Peninsula',
                            'North Africa', 'Western Europe'],
                'correct_index': 0,
                'explanation': 'Indonesia, Pakistan, India and Bangladesh hold a large share of the global total.',
                'section': '“All Muslims are Arabs”',
                'difficulty': 'easy',
            },
            {
                'text': 'The Qur’anic word for fighting is…',
                'options': ['qital', 'jihad', 'hijra', 'daʿwah'],
                'correct_index': 0,
                'explanation': 'Jihad is broader striving; qital is the specific word for fighting.',
                'section': '“Jihad means holy war”',
                'difficulty': 'medium',
            },
            {
                'text': 'Which statement about the “greater jihad” report is accurate?',
                'options': ['Its chain is weak, though its meaning is supported elsewhere',
                            'It is the most authentic hadith in Bukhari',
                            'It is a verse of the Qur’an',
                            'It was narrated by Abu Bakr'],
                'correct_index': 0,
                'explanation': 'The report is weak in transmission; the priority of inner struggle is established from the Qur’an and stronger hadiths.',
                'section': '“Jihad means holy war”',
                'difficulty': 'hard',
            },
            {
                'text': 'A Muslim society denies girls an education. How should a learner describe this?',
                'options': ['A custom contradicting the Qur’an and Sunnah',
                            'A command of the Qur’an',
                            'A universal Muslim practice',
                            'A required condition of faith'],
                'correct_index': 0,
                'explanation': 'The sources command knowledge and justice; the practice is cultural, not revealed.',
                'section': '“Islam oppresses women”',
                'difficulty': 'medium',
            },
            {
                'text': 'The best response to a hostile generalisation about Islam is to…',
                'options': ['distinguish the source, the practice and the context',
                            'deny that any criticism can be true',
                            'quote the longest verse you know',
                            'refuse to discuss it'],
                'correct_index': 0,
                'explanation': 'Distinction answers the claim without denying the failures of Muslims.',
                'section': '“Islam was spread by the sword”',
                'difficulty': 'hard',
            },
        ],
    },

    'Halal and haram basics': {
        'one_line': 'The clear line between permitted and forbidden, the grey '
                    'space between, and how a Muslim decides.',
        'objectives': [
            'Define halal, haram and the intermediate category of the doubtful.',
            'Explain why the default for food and dealings is permissibility.',
            'Identify the clearest prohibitions in the Qur’an and Sunnah.',
            'Apply the rule of the doubtful without turning religion into anxiety.',
        ],
        'hook': (
            "A supermarket shelf is a small school of law. One packet carries a "
            "green label, another a warning, a third nothing at all. Behind "
            "the labels sits a larger question: who has the authority to call "
            "a thing permitted or forbidden? The Prophet ﷺ gave the answer in "
            "one sentence that has organised Muslim conscience for fourteen "
            "centuries: the lawful is clear, the unlawful is clear, and "
            "between them are matters many people do not know."
        ),
        'beats': [
            ('Three categories, not two', (
                "The hadith of al-Nu'man ibn Bashir divides things into three: "
                "*halal* (permitted), *haram* (forbidden), and *shubhah* "
                "(doubtful) — matters that are not clear to many people. The "
                "one who avoids the doubtful protects his religion and his "
                "honour; the one who grazes near a sanctuary soon falls into "
                "it (Sahih al-Bukhari 52).\\n\\n"
                "Jurists add two more categories that describe the space "
                "between: *makruh* (disliked but not sinful) and *mustahabb* "
                "(recommended but not obligatory). This is not a loophole "
                "system. It is a recognition that revelation gives clear "
                "limits and then leaves room for judgement, custom and "
                "circumstance. The heart is the place where the three "
                "categories become a life: the hadith ends with the image of "
                "a shepherd and a sanctuary, and with the warning that the "
                "limbs of the body are a lump of flesh that can corrupt the "
                "whole."
            )),
            ('The default is permission', (
                "The Qur'an says that everything on earth was created for "
                "humanity (2:29), and commands: “O mankind, eat from whatever "
                "is on earth that is lawful and good” (2:168). The default in "
                "food, clothing, trade and custom is permission. A thing does "
                "not become forbidden because it is unfamiliar, foreign or "
                "disliked by a particular culture.\\n\\n"
                "The Qur'an also warns against inventing prohibitions: “Do not "
                "say about what your tongues assert as truth, 'This is lawful "
                "and this is unlawful,' to invent falsehood about Allah” "
                "(16:116). The Prophet ﷺ rebuked companions who wanted to "
                "renounce marriage, food or sleep as a form of piety: “Whoever "
                "turns away from my Sunnah is not of me” (Sahih al-Bukhari "
                "5063). Piety is obedience, not a competition in abstention."
            )),
            ('What is clearly forbidden', (
                "The clearest food prohibitions are carrion, blood, the flesh "
                "of swine, and animals dedicated to other than Allah (2:173; "
                "5:3). Intoxicants and gambling are forbidden (5:90), as are "
                "interest (2:275), oppression, theft, adultery, slander and "
                "the taking of life without right. The list is longer than "
                "food, and food is the smallest part of it.\\n\\n"
                "The Qur'an explains the logic: the forbidden is harmful or "
                "corrupting, and the permitted is good (*tayyib*). The "
                "scholars add conditions: meat must be slaughtered properly, "
                "with a sharp blade and the name of Allah, and the animal must "
                "be healthy. These are not arbitrary rules. They teach "
                "reverence for life, gratitude for provision and discipline "
                "in appetite."
            )),
            ('Doubt without scruple', (
                "The Prophet ﷺ gave a working rule: “Leave what makes you "
                "doubt for what does not make you doubt” (Sunan al-Tirmidhi "
                "2518, graded hasan). That is not a command to investigate "
                "every ingredient on every packet until faith becomes a "
                "nervous disorder. Certainty is not removed by doubt: if you "
                "know a dish is permissible and merely suspect it may not be, "
                "the suspicion does not make it forbidden.\\n\\n"
                "The middle path has two guards. On one side, do not call "
                "something haram without evidence. On the other, do not "
                "dismiss a genuine doubt to protect a habit. Ask a qualified "
                "scholar or a trusted local body, follow the label if it is "
                "reliable, and remember that the purpose of the law is to "
                "make life good, not to make it unbearable."
            )),
        ],
        'text': (
            'يَا أَيُّهَا النَّاسُ كُلُوا مِمَّا فِي الْأَرْضِ حَلَالًا طَيِّبًا '
            'وَلَا تَتَّبِعُوا خُطُوَاتِ الشَّيْطَانِ',
            'O mankind, eat from whatever is on earth [that is] lawful and '
            'good and do not follow the footsteps of Satan.',
            '2:168',
            "The verse joins halal to tayyib: permitted and wholesome. Lawful "
            "food is not merely a legal category; it is meant to be good for "
            "the body and the conscience."
        ),
        'hadith': (
            'The lawful is clear and the unlawful is clear, and between them '
            "are doubtful matters that many people do not know. Whoever "
            "avoids the doubtful protects his religion and his honour.",
            'Sahih al-Bukhari 52',
            'H — sahih',
        ),
        'turn': (
            "Choose three products in your kitchen and read one ingredient "
            "label each. Mark them halal, haram or doubtful. For each doubtful "
            "item, decide whether you will investigate it or leave it — and "
            "write down which. The exercise trains the difference between a "
            "question and a scruple."
        ),
        'slip': (
            "**“If I do not know for certain, it is haram.”** That reverses "
            "the default. The Qur'an permits what is good and forbids what is "
            "clearly harmful; ignorance is not a prohibition. The rule of "
            "leaving the doubtful applies to a real uncertainty about a "
            "specific item, not to every unfamiliar cuisine. Turning religion "
            "into a permanent suspicion is the opposite of the ease the "
            "Prophet ﷺ described."
        ),
        'practice': (
            "For one week, before buying or ordering, ask two questions: is "
            "there a clear text against this, and is there a real doubt about "
            "this particular item? If the first is no and the second is no, "
            "buy it without guilt. If the first is yes, leave it. If the "
            "second is yes, ask someone who knows."
        ),
        'recap': [
            'The lawful is clear, the unlawful is clear, and the doubtful sits between.',
            'The default for food and dealings is permission.',
            'The clearest prohibitions cover food, drink, wealth and harm.',
            'Certainty is not removed by suspicion.',
            'Scruple beyond knowledge is not piety; it is anxiety.',
        ],
        'check': [
            ('Name the three categories in the hadith of al-Nu’man ibn Bashir.',
             'Halal, haram and shubhah — the doubtful matters many people do '
             'not know.'),
            ('What is the default ruling for a food you have never seen before?',
             'Permissibility, unless there is evidence of harm or a clear '
             'prohibition.'),
            ('When does “leave the doubtful” become a scruple?',
             'When there is no real doubt about the item, only an anxious '
             'habit of suspicion; the rule addresses genuine uncertainty.'),
        ],
        'key_terms': [
            ('Halal', 'Permitted by the law.'),
            ('Haram', 'Forbidden by the law.'),
            ('Shubhah', 'Doubtful; a matter whose ruling is not clear to the person.'),
            ('Makruh', 'Disliked but not sinful.'),
            ('Zabihah', 'An animal slaughtered according to the required conditions.'),
        ],
        'sources': [
            {'citation': 'Qur’an 2:168', 'kind': 'quran', 'grade': 'quran',
             'note': 'Eat what is lawful and good.'},
            {'citation': 'Qur’an 5:3', 'kind': 'quran', 'grade': 'quran',
             'note': 'The food prohibitions.'},
            {'citation': 'Qur’an 5:90', 'kind': 'quran', 'grade': 'quran',
             'note': 'Intoxicants and gambling.'},
            {'citation': 'Sahih al-Bukhari 52', 'kind': 'hadith', 'grade': 'sahih',
             'note': 'The lawful, the unlawful and the doubtful.'},
        ],
        'quiz': [
            {
                'text': 'The default ruling for food and trade is…',
                'options': ['permission', 'prohibition', 'dislike', 'doubt'],
                'correct_index': 0,
                'explanation': 'The Qur’an permits what is good and only forbids what is clearly harmful.',
                'section': 'The default is permission',
                'difficulty': 'easy',
            },
            {
                'text': 'Which hadith divides matters into lawful, unlawful and doubtful?',
                'options': ['Sahih al-Bukhari 52', 'Sahih Muslim 8',
                            'Sahih al-Bukhari 39', 'Sunan al-Tirmidhi 2518'],
                'correct_index': 0,
                'explanation': 'The hadith of al-Nu’man ibn Bashir is Bukhari 52.',
                'section': 'Three categories, not two',
                'difficulty': 'easy',
            },
            {
                'text': 'Which of these is not one of the food prohibitions in 5:3?',
                'options': ['Fish', 'Carrion', 'Blood', 'Swine flesh'],
                'correct_index': 0,
                'explanation': 'Fish is permitted; the verse lists carrion, blood, swine and what is dedicated to other than Allah.',
                'section': 'What is clearly forbidden',
                'difficulty': 'medium',
            },
            {
                'text': 'What does *tayyib* add to *halal*?',
                'options': ['Wholesomeness and goodness', 'Luxury',
                            'A higher price', 'A cultural preference'],
                'correct_index': 0,
                'explanation': 'The Qur’an joins lawful to good: the permitted is meant to benefit, not merely be legally allowed.',
                'section': 'What is clearly forbidden',
                'difficulty': 'medium',
            },
            {
                'text': 'A Muslim suspects a dish may contain a forbidden ingredient but has no evidence. What is the ruling?',
                'options': ['It remains permissible; suspicion alone does not make it haram',
                            'It is haram immediately',
                            'It must be destroyed',
                            'It is forbidden only for scholars'],
                'correct_index': 0,
                'explanation': 'Certainty is not removed by doubt; investigate if practical, but do not invent a prohibition.',
                'section': 'Doubt without scruple',
                'difficulty': 'hard',
            },
            {
                'text': 'Which attitude best matches the lesson?',
                'options': ['Use the clear limits and refuse to invent new ones',
                            'Treat every unfamiliar food as haram',
                            'Ignore all labels',
                            'Declare whatever you dislike haram'],
                'correct_index': 0,
                'explanation': 'The law has clear limits and a default of permission; scruple is not legislation.',
                'section': 'Doubt without scruple',
                'difficulty': 'hard',
            },
        ],
    },

    'Ramadan overview': {
        'one_line': 'Why Muslims fast, what the month changes, and how to make '
                    'it count.',
        'objectives': [
            'Explain the obligation and purpose of fasting from 2:183–185.',
            'List the main exemptions and what replaces the fast.',
            'Describe the daily rhythm of Ramadan and its extra worship.',
            'Avoid both ritual without spirit and enthusiasm without knowledge.',
        ],
        'hook': (
            "The first fast is usually harder than expected, and the first "
            "iftar is usually stranger than expected: a room full of people "
            "who have been hungry all day laughing over dates and water. "
            "Ramadan is not a famine and it is not a festival of food at "
            "night. It is a month of training, and the training has a stated "
            "aim. The Qur'an gives it in one word: taqwa."
        ),
        'beats': [
            ('The command and its purpose', (
                "“O you who have believed, decreed upon you is fasting as it "
                "was decreed upon those before you that you may become "
                "righteous” (2:183). The fast runs from the first light of "
                "dawn to sunset and covers food, drink and marital intimacy. "
                "But the purpose is not hunger. It is taqwa: the habit of "
                "pausing before a permitted desire because Allah has asked "
                "you to.\\n\\n"
                "The Prophet ﷺ widened the fast beyond the stomach: “Whoever "
                "does not give up false speech and evil deeds, Allah has no "
                "need of his giving up food and drink” (Sahih al-Bukhari "
                "1903). A fast that ends at sunset but leaves the tongue "
                "unfasted all day has missed its training. The month is a "
                "workshop for the rest of the year."
            )),
            ('Who fasts and who is excused', (
                "Fasting is obligatory on every adult Muslim who is sane, "
                "healthy and resident. The Qur'an excuses the ill and the "
                "traveller, who make up the missed days later: “Whoever is ill "
                "or on a journey — then an equal number of other days” "
                "(2:185). Pregnant and breastfeeding women, and those for whom "
                "fasting would cause harm, are excused according to their "
                "situation, with make-up days or *fidyah* — feeding a poor "
                "person — depending on the case. Menstruating women do not "
                "fast and make up the days later; they do not pray during "
                "that time and do not make up the prayers.\\n\\n"
                "The verse ends: “Allah intends for you ease and does not "
                "intend for you hardship” (2:185). That is why judging another "
                "person's fast is a dangerous habit. You do not know their "
                "illness, their travel, their pregnancy or their private "
                "conversation with Allah."
            )),
            ('A day in Ramadan', (
                "The day begins with *suhoor*, the pre-dawn meal. The Prophet "
                "ﷺ said, “Take suhoor, for in suhoor there is blessing” (Sahih "
                "al-Bukhari 1923). The fast opens at sunset with *iftar*, and "
                "the Sunnah is to hasten it: “The people will remain on the "
                "right path as long as they hasten the breaking of the fast” "
                "(Sahih al-Bukhari 1957). Dates and water are enough; the "
                "crowded table is custom, not requirement.\\n\\n"
                "The nights carry extra prayer. *Taraweeh* is a voluntary "
                "congregational prayer after Isha; the Prophet ﷺ prayed it and "
                "then stopped leading it every night for fear it would become "
                "obligatory (Sahih al-Bukhari 1129). The last ten nights are "
                "the heart of the month, when the Qur'an was sent down and "
                "when *Laylat al-Qadr* is sought (97:1–5). The Prophet ﷺ was "
                "most generous in Ramadan (Sahih al-Bukhari 6), and the month "
                "is the best time to renew a relationship with the Qur'an."
            )),
            ('Beyond hunger', (
                "Ramadan is a month of community as well as restraint. The "
                "Prophet ﷺ called it a month of sharing, and the iftar of a "
                "fasting person carries reward even if the host is poor. It is "
                "also a month of repair: the Prophet ﷺ said, “Whoever does not "
                "give up false speech and evil deeds…” and he warned against "
                "quarrelling. A fasting person who insults another has "
                "forgotten what the fast is for.\\n\\n"
                "Two errors bookend the month. The first is ritual without "
                "spirit: counting the hours and missing the point. The second "
                "is enthusiasm without knowledge: starting every optional "
                "practice in the first week and collapsing by the second. The "
                "Sunnah is moderate and steady. The Prophet ﷺ said that the "
                "most beloved deeds to Allah are those done consistently, even "
                "if small (Sahih al-Bukhari 6464)."
            )),
        ],
        'text': (
            'شَهْرُ رَمَضَانَ الَّذِي أُنزِلَ فِيهِ الْقُرْآنُ هُدًى لِّلنَّاسِ '
            'وَبَيِّنَاتٍ مِّنَ الْهُدَىٰ وَالْفُرْقَانِ',
            'The month of Ramadan is that in which was revealed the Qur’an, a '
            'guidance for the people and clear proofs of guidance and '
            'criterion.',
            '2:185',
            "The verse ties the fast to the revelation. Ramadan is not only a "
            "month of hunger; it is the month in which guidance arrived, and "
            "the fast is a response to that gift."
        ),
        'hadith': (
            'Whoever fasts Ramadan out of faith and hope for reward, his past '
            'sins will be forgiven.',
            'Sahih al-Bukhari 38',
            'H — sahih',
        ),
        'turn': (
            "Write a one-page Ramadan plan with four lines: one habit to stop, "
            "one act to start, one person to reconcile with, and one regular "
            "charity. Keep the plan small enough to survive a bad day. On the "
            "last night, read it again and mark what actually happened."
        ),
        'slip': (
            "**“Ramadan is about feeling sorry for the poor.”** Solidarity with "
            "the hungry is real, and the month should produce generosity. But "
            "the primary purpose stated in the Qur'an is taqwa — obedience and "
            "restraint before Allah. Reducing the fast to social empathy turns "
            "worship into a diet with a cause, and it lets a person break the "
            "fast on the poor while leaving the tongue and the heart unfastened."
        ),
        'practice': (
            "In the first week, break your fast with water and dates before "
            "the main meal, and pause for one minute before eating. Notice the "
            "difference between need and want. Give the price of one meal to "
            "someone who needs it, and do it before the month ends."
        ),
        'recap': [
            'Fasting is from dawn to sunset; its purpose is taqwa.',
            'The ill, travellers, pregnant and breastfeeding women are excused.',
            'Suhoor and hastening iftar are Sunnah.',
            'Taraweeh and the last ten nights carry special reward.',
            'The fast of the tongue matters as much as the fast of the stomach.',
        ],
        'check': [
            ('What is the stated purpose of fasting in 2:183?',
             'Taqwa — God-consciousness and restraint.'),
            ('What does a traveller or an ill person do about missed fasts?',
             'Make up an equal number of days later, when able.'),
            ('Why did the Prophet ﷺ stop leading taraweeh every night?',
             'Out of concern that it would become obligatory for the community.'),
        ],
        'key_terms': [
            ('Sawm', 'Fasting, especially the fast of Ramadan.'),
            ('Suhoor', 'The pre-dawn meal before the fast.'),
            ('Iftar', 'The meal that breaks the fast at sunset.'),
            ('Taraweeh', 'The voluntary night prayer in Ramadan.'),
            ('Laylat al-Qadr', 'The Night of Decree in the last ten nights.'),
        ],
        'sources': [
            {'citation': 'Qur’an 2:183', 'kind': 'quran', 'grade': 'quran',
             'note': 'The command to fast and its purpose.'},
            {'citation': 'Qur’an 2:185', 'kind': 'quran', 'grade': 'quran',
             'note': 'The month of the Qur’an, ease and exemptions.'},
            {'citation': 'Qur’an 97:1–5', 'kind': 'quran', 'grade': 'quran',
             'note': 'Laylat al-Qadr.'},
            {'citation': 'Sahih al-Bukhari 38', 'kind': 'hadith', 'grade': 'sahih',
             'note': 'The reward of fasting Ramadan with faith.'},
        ],
        'quiz': [
            {
                'text': 'The stated purpose of fasting in 2:183 is…',
                'options': ['taqwa', 'weight loss', 'social solidarity alone',
                            'a test of endurance'],
                'correct_index': 0,
                'explanation': 'The verse ends “that you may become righteous.”',
                'section': 'The command and its purpose',
                'difficulty': 'easy',
            },
            {
                'text': 'Which person is excused from fasting with make-up days later?',
                'options': ['A healthy resident', 'A traveller', 'A child',
                            'A person who dislikes hunger'],
                'correct_index': 1,
                'explanation': '2:185 excuses illness and travel, with an equal number of other days.',
                'section': 'Who fasts and who is excused',
                'difficulty': 'easy',
            },
            {
                'text': 'The pre-dawn meal is called…',
                'options': ['suhoor', 'iftar', 'taraweeh', 'fidyah'],
                'correct_index': 0,
                'explanation': 'Suhoor is the meal before dawn; iftar breaks the fast.',
                'section': 'A day in Ramadan',
                'difficulty': 'easy',
            },
            {
                'text': 'Why did the Prophet ﷺ eventually pray taraweeh at home?',
                'options': ['He feared it would become obligatory',
                            'He disliked congregation',
                            'The mosque was closed',
                            'He was too old to stand'],
                'correct_index': 0,
                'explanation': 'He feared the community would treat it as an obligation.',
                'section': 'A day in Ramadan',
                'difficulty': 'medium',
            },
            {
                'text': 'Which hadith widens the fast beyond food and drink?',
                'options': ['“Whoever does not give up false speech…”',
                            '“Take suhoor…”',
                            '“Hasten the iftar…”',
                            '“The best of you learn the Qur’an…”'],
                'correct_index': 0,
                'explanation': 'Bukhari 1903 ties the fast to speech and deeds.',
                'section': 'Beyond hunger',
                'difficulty': 'medium',
            },
            {
                'text': 'What is the balanced Ramadan plan described in the lesson?',
                'options': ['Small, consistent acts that survive the month',
                            'Every optional practice in the first week',
                            'Fasting without any extra prayer',
                            'Breaking the fast early to save energy'],
                'correct_index': 0,
                'explanation': 'The Prophet ﷺ praised consistent deeds, even if small (Bukhari 6464).',
                'section': 'Beyond hunger',
                'difficulty': 'hard',
            },
        ],
    },

    'Eid al-Fitr': {
        'one_line': 'The festival that ends Ramadan: its prayer, its giving, '
                    'and its joy.',
        'objectives': [
            'Explain what Eid al-Fitr celebrates and when it begins.',
            'Describe the Eid prayer and the takbir.',
            'Explain zakat al-fitr: who pays, how much, and when.',
            'Distinguish the Sunnah of celebration from cultural excess.',
        ],
        'hook': (
            "The night before Eid is rarely quiet. Children check their "
            "clothes, mothers finish the food, and someone is still looking "
            "for a missing shoe. But the day does not begin with the new "
            "clothes. It begins with a payment made before the prayer so that "
            "a poor family can eat and celebrate too. The joy is real, and it "
            "is meant to be shared."
        ),
        'beats': [
            ('A day of breaking the fast', (
                "Eid al-Fitr falls on the first day of Shawwal, the month after "
                "Ramadan. The Qur'an ties the festival to the completion of "
                "the fast: “so that you may complete the period and magnify "
                "Allah for that to which He has guided you” (2:185). The "
                "takbir is recited from the evening before until the prayer, "
                "and the whole day is a response of gratitude.\\n\\n"
                "The Prophet ﷺ ate dates before going out for the Eid prayer "
                "(Sahih al-Bukhari 953), a small sign that the fast was over "
                "and the celebration had begun. He wore his best clothes, "
                "changed his route home, and joined the community. The "
                "festival is religious in its core: the joy is the joy of "
                "worship completed, not merely a cultural holiday."
            )),
            ('The Eid prayer', (
                "The Eid prayer is two rak'ahs with extra takbirs, offered in "
                "the morning after sunrise. It has no adhan or iqamah; the "
                "call to gather is “al-salatu jami'ah” — the prayer is "
                "gathering. The khutbah comes after the prayer, unlike the "
                "Friday khutbah. The Prophet ﷺ prayed before the sermon, and "
                "Ibn Abbas described joining him for the Eid prayer and then "
                "the sermon (Sahih al-Bukhari 953).\\n\\n"
                "Women and children attend. The Prophet ﷺ told women to come "
                "out even if they could not pray, so they could share the "
                "gathering and the supplication (Sahih al-Bukhari 974). The "
                "number of takbirs differs between schools; the point is the "
                "congregation, not the count. If you miss the prayer, two "
                "rak'ahs on your own fulfil the Sunnah."
            )),
            ('Zakat al-fitr', (
                "Ibn Umar said: “The Messenger of Allah ﷺ made obligatory the "
                "payment of one sa' of dates or one sa' of barley as zakat "
                "al-fitr on every Muslim, slave or free, male or female, young "
                "or old” (Sahih al-Bukhari 1503). It is due from every person "
                "who has more than their own food for the day and night, and "
                "the head of the household pays for dependants. It must reach "
                "the poor before the Eid prayer; delaying it past the prayer "
                "turns it into ordinary charity.\\n\\n"
                "The purpose is stated in the hadith: it purifies the fasting "
                "person from idle talk and indecency, and feeds the poor "
                "(Sunan Abi Dawud 1609, graded hasan). A sa' is roughly three "
                "kilograms of the local staple food, or its value in the "
                "Hanafi school. The point is not the exact measure but the "
                "timing and the reach: no one should be left out of the "
                "celebration."
            )),
            ('Joy with boundaries', (
                "Eid is a day of permitted joy. The Prophet ﷺ let Aisha watch "
                "the Abyssinians playing in the mosque, and when Abu Bakr "
                "objected he said, “Leave them, for these are the days of "
                "Eid” (Sahih al-Bukhari 952). Singing, good food, gifts and "
                "visits are allowed, provided they do not cross into what is "
                "forbidden: waste, showing off, backbiting, or the old "
                "family quarrel revived at the table.\\n\\n"
                "The Sunnah also includes visiting the sick, reconciling with "
                "someone you have avoided, and giving to children who are not "
                "your own. A festival that feeds the wealthy and leaves the "
                "poor watching from the street has kept the form and lost the "
                "purpose. The Prophet ﷺ said, “The best of deeds is to make a "
                "believer happy” (Tabarani, graded hasan by some scholars)."
            )),
        ],
        'text': (
            'قَدْ أَفْلَحَ مَن تَزَكَّىٰ ۞ وَذَكَرَ اسْمَ رَبِّهِ فَصَلَّىٰ',
            'He has certainly succeeded who purifies himself, and mentions '
            'the name of his Lord and prays.',
            '87:14–15',
            "The verses join purification, remembrance and prayer. On Eid the "
            "purification is both inward — the fast just completed — and "
            "outward — the zakat that feeds the poor."
        ),
        'hadith': (
            'The Prophet ﷺ did not go out on the day of Eid al-Fitr until he '
            'had eaten dates.',
            'Sahih al-Bukhari 953',
            'H — sahih',
        ),
        'turn': (
            "Before the next Eid, set aside zakat al-fitr early enough to pay "
            "it before the prayer. On the day itself, greet five people you "
            "have not spoken to since the last Eid, and visit one household "
            "that is usually forgotten. Write down one thing you will not "
            "carry into the day from last year's quarrel."
        ),
        'slip': (
            "**“Eid is just culture; the religious part is Ramadan.”** The Eid "
            "prayer, the takbir and zakat al-fitr are acts of worship "
            "practised by the Prophet ﷺ. Cultural forms — clothes, food, "
            "visits — are allowed and can be beautiful, but they are the "
            "wrapper, not the gift. A Muslim who prays and pays the zakat has "
            "kept the core even if the celebration is simple."
        ),
        'practice': (
            "Calculate zakat al-fitr for your household, using the staple food "
            "of your area or its value, and pay it to a family who will use it "
            "for food. Do it at least two days before Eid so the family can "
            "prepare. If you cannot afford it, ask a local mosque for help "
            "without shame."
        ),
        'recap': [
            'Eid al-Fitr is the first of Shawwal, after Ramadan.',
            'The Eid prayer is two rak’ahs with takbirs; the khutbah follows.',
            'Zakat al-fitr is due before the Eid prayer.',
            'The day is for gratitude, family and reconciliation.',
            'Joy is permitted; waste and showing off are not.',
        ],
        'check': [
            ('When does Eid al-Fitr begin?',
             'On the first day of Shawwal, after the completion of Ramadan.'),
            ('What is zakat al-fitr, and when must it be paid?',
             'A sa’ of the local staple food, or its value, due from every '
             'Muslim who can afford it, paid before the Eid prayer.'),
            ('How did the Prophet ﷺ respond to singing and play on Eid?',
             'He allowed it, saying these are the days of Eid, while keeping '
             'the mosque and the day within its limits.'),
        ],
        'key_terms': [
            ('Eid al-Fitr', 'The festival of breaking the fast, on 1 Shawwal.'),
            ('Zakat al-Fitr', 'A charity due from every able Muslim before the Eid prayer.'),
            ('Sa’', 'A measure of volume, roughly three kilograms of staple food.'),
            ('Takbir', 'The declaration “Allahu akbar”, recited through Eid.'),
            ('Khutbah', 'The sermon delivered after the Eid prayer.'),
        ],
        'sources': [
            {'citation': 'Qur’an 2:185', 'kind': 'quran', 'grade': 'quran',
             'note': 'Completing the fast and magnifying Allah.'},
            {'citation': 'Sahih al-Bukhari 953', 'kind': 'hadith', 'grade': 'sahih',
             'note': 'The Eid prayer before the sermon; eating dates.'},
            {'citation': 'Sahih al-Bukhari 1503', 'kind': 'hadith', 'grade': 'sahih',
             'note': 'Zakat al-fitr on every Muslim.'},
            {'citation': 'Sunan Abi Dawud 1609', 'kind': 'hadith', 'grade': 'hasan',
             'note': 'The purpose of zakat al-fitr.'},
        ],
        'quiz': [
            {
                'text': 'Eid al-Fitr falls on…',
                'options': ['1 Shawwal', '1 Ramadan', '10 Dhu al-Hijjah', '1 Muharram'],
                'correct_index': 0,
                'explanation': 'It is the first day of Shawwal, after Ramadan.',
                'section': 'A day of breaking the fast',
                'difficulty': 'easy',
            },
            {
                'text': 'The Eid khutbah comes…',
                'options': ['after the prayer', 'before the prayer',
                            'instead of the prayer', 'only at night'],
                'correct_index': 0,
                'explanation': 'The Prophet ﷺ prayed first and then delivered the sermon.',
                'section': 'The Eid prayer',
                'difficulty': 'easy',
            },
            {
                'text': 'Zakat al-fitr must be paid…',
                'options': ['before the Eid prayer', 'after the Eid prayer',
                            'at the end of Shawwal', 'only by the wealthy'],
                'correct_index': 0,
                'explanation': 'Its purpose is to feed the poor for the day, so it is paid before the prayer.',
                'section': 'Zakat al-fitr',
                'difficulty': 'medium',
            },
            {
                'text': 'What is one sa’ roughly equal to?',
                'options': ['About three kilograms of staple food',
                            'One hundred grams of dates',
                            'A full sheep', 'One month of wages'],
                'correct_index': 0,
                'explanation': 'A sa’ is a volume measure, roughly 3 kg of the local staple.',
                'section': 'Zakat al-fitr',
                'difficulty': 'medium',
            },
            {
                'text': 'The Prophet ﷺ allowed singing and play on Eid because…',
                'options': ['these are the days of Eid',
                            'the mosque was empty',
                            'Abu Bakr asked him to',
                            'it was a wedding'],
                'correct_index': 0,
                'explanation': 'He said, “Leave them, for these are the days of Eid” (Bukhari 952).',
                'section': 'Joy with boundaries',
                'difficulty': 'medium',
            },
            {
                'text': 'Which attitude best preserves the purpose of Eid?',
                'options': ['Share the joy with the poor and reconcile',
                            'Spend beyond your means to impress relatives',
                            'Skip the prayer to prepare food',
                            'Revive an old family quarrel'],
                'correct_index': 0,
                'explanation': 'The day is gratitude, generosity and repair, not display.',
                'section': 'Joy with boundaries',
                'difficulty': 'hard',
            },
        ],
    },

    'Eid al-Adha': {
        'one_line': 'The festival of sacrifice: Ibrahim’s trial, the meaning '
                    'of the animal, and the ethics of the day.',
        'objectives': [
            'Explain the story of Ibrahim’s sacrifice and its Qur’anic meaning.',
            'Describe the acts of Eid al-Adha: prayer, sacrifice and sharing.',
            'Explain the rules and ethics of the sacrifice.',
            'Correct the idea that the animal is a payment for sin.',
        ],
        'hook': (
            "The story is strange enough that children ask about it for years: "
            "a father told to sacrifice his son, a son who agrees, a knife "
            "that does not do what knives do, and a ram instead. The Qur'an "
            "calls it a clear trial. The point was never that Allah wanted a "
            "child. The point was whether Ibrahim would hand over what he "
            "loved most — and the answer arrived as mercy."
        ),
        'beats': [
            ('The trial and the ransom', (
                "The Qur'an tells the story in Surah al-Saffat: Ibrahim says, "
                "“My son, indeed I have seen in a dream that I must sacrifice "
                "you, so see what you think.” The son answers, “Do as you are "
                "commanded; you will find me, if Allah wills, among the "
                "patient” (37:102). The command is tested, the son consents, "
                "and then: “We ransomed him with a great sacrifice” (37:107).\\n\\n"
                "The story is not a licence for violence. It is a story about "
                "the limits of love: even the dearest thing can become an idol "
                "if it is placed above obedience. The son's consent matters "
                "too; this is not a silent victim but a willing participant. "
                "Muslims commemorate the willingness, not the act. The animal "
                "is a sign of ransom and gratitude, not a repetition of the "
                "trial."
            )),
            ('The day and the prayer', (
                "Eid al-Adha falls on 10 Dhu al-Hijjah, the day of *nahr* "
                "(sacrifice), during the days of Hajj. The day begins with the "
                "Eid prayer, two rak'ahs with takbirs, followed by the "
                "khutbah. The Prophet ﷺ said, “The first thing we do on this "
                "day is to offer the prayer, then we return and offer the "
                "sacrifice; whoever does that has fulfilled the Sunnah” "
                "(Sahih al-Bukhari 968).\\n\\n"
                "The takbir is recited from the first day of Dhu al-Hijjah "
                "until the afternoon of the thirteenth. The one who intends to "
                "sacrifice refrains from cutting hair and nails once Dhu "
                "al-Hijjah begins, following the Prophet's ﷺ instruction "
                "(Sahih Muslim 1977). The day is a congregation before it is a "
                "meal: prayer, then sacrifice, then sharing."
            )),
            ('The sacrifice and its rules', (
                "The *udhiyah* is a sacrificial animal offered for Allah during "
                "the days of Eid. It may be a sheep or goat (one share), or a "
                "cow or camel shared by seven. The animal must be healthy and "
                "of the required age; the slaughter must be swift, with a "
                "sharp blade, and the name of Allah pronounced. The Qur'an "
                "says, “Their meat will not reach Allah, nor will their blood, "
                "but what reaches Him is taqwa from you” (22:37).\\n\\n"
                "The meat is divided into three shares: for the family, for "
                "neighbours and friends, and for the poor. Some scholars make "
                "the poor share obligatory; others recommend it. The ethics "
                "are not optional: no animal is dragged to slaughter, no "
                "animal is harmed for display, and no meat is wasted. A "
                "sacrifice that feeds the wealthy and ignores the poor has "
                "kept the form and lost the meaning."
            )),
            ('The Hajj connection', (
                "Eid al-Adha is the festival of the pilgrims as well as the "
                "community at home. The pilgrims at Mina sacrifice after the "
                "day of Arafah, and the rest of the ummah joins them in "
                "worship from a distance. The Prophet ﷺ called the day of "
                "nahr the greatest day of Hajj (Sahih al-Bukhari, Book of "
                "Hajj), and the days that follow are the days of *tashriq*, "
                "when eating, drinking and remembering Allah are joined.\\n\\n"
                "For a Muslim who is not on Hajj, the day is a rehearsal of "
                "the same lessons: obedience, gratitude, generosity and the "
                "reminder that everything we own is held in trust. The animal "
                "is not a bribe and not a substitute for a person. It is a "
                "sign that the heart has let go of something it could have "
                "kept."
            )),
        ],
        'text': (
            'وَفَدَيْنَاهُ بِذِبْحٍ عَظِيمٍ',
            'And We ransomed him with a great sacrifice.',
            '37:107',
            "The verse is the pivot of the story: the trial ends not with "
            "death but with a ransom. The sacrifice of Eid is a commemoration "
            "of mercy, not a payment that buys mercy."
        ),
        'hadith': (
            'The first thing we do on this day is to offer the prayer, then we '
            'return and offer the sacrifice. Whoever does that has fulfilled '
            'the Sunnah.',
            'Sahih al-Bukhari 968',
            'H — sahih',
        ),
        'turn': (
            "Plan the sacrifice before the day arrives. Decide the three "
            "shares in advance — family, neighbours, poor — and choose a "
            "provider who will treat the animal well. If you are not "
            "sacrificing, give the value of a share to a family in need and "
            "visit someone who rarely receives meat."
        ),
        'slip': (
            "**“The sacrifice is a payment for sin.”** The Qur'an says the meat "
            "and blood do not reach Allah; what reaches Him is taqwa (22:37). "
            "The animal is an act of obedience and gratitude, not a "
            "transaction that buys forgiveness. Forgiveness comes from Allah "
            "through repentance, and the sacrifice is a sign of a heart that "
            "has submitted, not a receipt for a debt."
        ),
        'practice': (
            "If you are sacrificing, confirm the animal's age and health, "
            "check that the slaughter will be swift and the knife sharp, and "
            "arrange the distribution before the day so the meat does not sit "
            "in a freezer while a neighbour goes without. If you are not, "
            "give a share's value to a family and tell them it is Eid."
        ),
        'recap': [
            'Eid al-Adha commemorates Ibrahim’s trial and the ransom.',
            'The day begins with the Eid prayer, then the sacrifice.',
            'The animal must be healthy and slaughtered with excellence.',
            'The meat is shared with family, neighbours and the poor.',
            'The sacrifice is obedience, not a payment for sin.',
        ],
        'check': [
            ('What did the son say when Ibrahim told him about the dream?',
             '“Do as you are commanded; you will find me, if Allah wills, '
             'among the patient” (37:102).'),
            ('When is the Eid al-Adha sacrifice offered?',
             'On 10 Dhu al-Hijjah, after the Eid prayer, and within the days '
             'of tashriq according to the schools.'),
            ('What reaches Allah from the sacrifice?',
             'Not the meat or the blood, but taqwa — the obedience and '
             'sincerity of the one who offers it (22:37).'),
        ],
        'key_terms': [
            ('Udhiyah', 'The sacrificial animal offered on Eid al-Adha.'),
            ('Nahr', 'The slaughter of the sacrifice; also the day of sacrifice.'),
            ('Tashriq', 'The days 11–13 Dhu al-Hijjah, after Eid.'),
            ('Takbir', 'The declaration “Allahu akbar” recited through the days.'),
        ],
        'sources': [
            {'citation': 'Qur’an 37:99–107', 'kind': 'quran', 'grade': 'quran',
             'note': 'The trial of Ibrahim and the ransom.'},
            {'citation': 'Qur’an 22:36–37', 'kind': 'quran', 'grade': 'quran',
             'note': 'The sacrifice and taqwa.'},
            {'citation': 'Sahih al-Bukhari 968', 'kind': 'hadith', 'grade': 'sahih',
             'note': 'Prayer before sacrifice.'},
            {'citation': 'Sahih Muslim 1977', 'kind': 'hadith', 'grade': 'sahih',
             'note': 'Refraining from hair and nails before the sacrifice.'},
        ],
        'quiz': [
            {
                'text': 'Eid al-Adha falls on…',
                'options': ['10 Dhu al-Hijjah', '1 Shawwal', '1 Ramadan', '10 Muharram'],
                'correct_index': 0,
                'explanation': 'It is the day of nahr during the Hajj season.',
                'section': 'The day and the prayer',
                'difficulty': 'easy',
            },
            {
                'text': 'In the Qur’anic story, the son responds to his father with…',
                'options': ['consent and patience', 'anger', 'silence', 'flight'],
                'correct_index': 0,
                'explanation': 'He says he will be among the patient (37:102).',
                'section': 'The trial and the ransom',
                'difficulty': 'easy',
            },
            {
                'text': 'A cow or camel may be shared by how many people?',
                'options': ['Seven', 'Two', 'Ten', 'One'],
                'correct_index': 0,
                'explanation': 'A cow or camel has seven shares; a sheep or goat is one.',
                'section': 'The sacrifice and its rules',
                'difficulty': 'medium',
            },
            {
                'text': 'What does 22:37 say reaches Allah from the sacrifice?',
                'options': ['Taqwa', 'The meat', 'The blood', 'The price'],
                'correct_index': 0,
                'explanation': 'The outward act is a sign; the heart’s obedience is what counts.',
                'section': 'The sacrifice and its rules',
                'difficulty': 'medium',
            },
            {
                'text': 'Why is the story of Ibrahim not a model for violence?',
                'options': ['It was a unique trial ending in ransom, and the son consented',
                            'It commands child sacrifice',
                            'It is a legend with no lesson',
                            'It applies only to prophets'],
                'correct_index': 0,
                'explanation': 'The Qur’an calls it a clear trial and replaces the son with a ram.',
                'section': 'The trial and the ransom',
                'difficulty': 'hard',
            },
            {
                'text': 'Which practice best captures the spirit of the day?',
                'options': ['Pray, sacrifice and share with the poor',
                            'Sacrifice only for display',
                            'Skip the prayer and cook',
                            'Keep all the meat for the family'],
                'correct_index': 0,
                'explanation': 'The Sunnah joins prayer, sacrifice and generosity.',
                'section': 'The Hajj connection',
                'difficulty': 'hard',
            },
        ],
    },
}
