"""Level 1 lesson packs, part E (lessons 24-28).

Charity, family, neighbours, honest trade and kindness to parents. Each pack
carries the full schema: objectives, four sections, a verse, a hadith, key
terms, sources and six quiz items.
"""

PACKS = {

    'Charity in Islam': {
        'one_line': 'Giving as a right, not a favour: sadaqah, secrecy, and '
                    'wealth that grows by spending.',
        'objectives': [
            'Distinguish obligatory zakat from voluntary sadaqah.',
            'Explain the Qur’anic image of charity as a seed that multiplies.',
            'Identify who deserves charity and how to give without humiliating.',
            'Choose a sustainable habit of giving from what you love.',
        ],
        'hook': (
            "A beggar at the door is an uncomfortable teacher. He asks for "
            "something you have, and in doing so he tests whether you believe "
            "what you say about wealth. The Qur'an does not present charity as "
            "a favour from the rich to the poor. It presents it as a right the "
            "poor hold over the wealth of the community, and as a loan to "
            "Allah that comes back multiplied."
        ),
        'beats': [
            ('A right, not a favour', (
                "Zakat is the obligatory annual payment on qualifying wealth; "
                "sadaqah is any voluntary giving, from money to a smile. The "
                "Qur'an names the eight categories who may receive zakat "
                "(9:60) and describes the righteous as those “in whose wealth "
                "there is a known right for the beggar and the deprived” "
                "(70:24–25). The poor are not an inconvenience to be managed; "
                "they are shareholders in the community's wealth.\\n\\n"
                "This is why the Qur'an praises giving in secret and warns "
                "against reminding the recipient of the favour: “A kind word "
                "and forgiveness are better than charity followed by injury” "
                "(2:263). The gift that humiliates has damaged what it was "
                "meant to repair. Charity is worship, and worship does not "
                "begin with humiliation."
            )),
            ('The seed that multiplies', (
                "“The example of those who spend their wealth in the way of "
                "Allah is like a seed which grows seven spikes; in each spike "
                "is a hundred grains. And Allah multiplies His reward for whom "
                "He wills” (2:261). The image is agricultural, not "
                "accounting: the giver does not lose what he gives; he plants "
                "it. The Prophet ﷺ said, “Charity does not decrease wealth” "
                "(Sahih Muslim 2588), a statement about barakah rather than "
                "bookkeeping.\\n\\n"
                "The Qur'an also says, “Whatever good you spend, He will "
                "replace it” (34:39). This does not mean that every gift "
                "returns as cash. It means that the giver is not abandoned. "
                "The community that gives circulates wealth instead of "
                "hoarding it, and the heart that gives is released from the "
                "fear that runs the miser's life."
            )),
            ('Secrecy and dignity', (
                "“If you disclose your charitable expenditures, they are good; "
                "but if you conceal them and give them to the poor, it is "
                "better for you” (2:271). Secrecy protects the recipient from "
                "shame and the giver from showing off. The Qur'an praises "
                "those who give to “the poor who do not beg” — the ones whose "
                "dignity hides their need (2:273). A community that only helps "
                "those who ask loudly will miss the people who need it most.\\n\\n"
                "Dignity has practical rules: do not photograph the recipient "
                "for a fundraising post without consent; do not make the gift "
                "a story at dinner; do not tie the gift to control. The "
                "Prophet ﷺ said, “The best charity is that which is given by "
                "a person who has little, and begin with those you are "
                "responsible for” (Sahih al-Bukhari 5355)."
            )),
            ('What to give, and how much', (
                "The Qur'an says, “Never will you attain righteousness until "
                "you spend from that which you love” (3:92), and forbids "
                "giving the worst of your goods while keeping the best for "
                "yourself (2:267). The standard is not the size of the gift "
                "but its truth: give something you would be happy to receive. "
                "Regular small giving is more sustainable than a dramatic "
                "gesture followed by months of nothing.\\n\\n"
                "The Prophet ﷺ widened charity beyond money: “Every act of "
                "goodness is charity” (Sahih al-Bukhari 6021). A smile, "
                "removing harm from a road, helping someone carry a load, "
                "listening to a lonely person — all of it counts. Begin with "
                "your dependants, then your neighbours, then the wider "
                "community. Charity begins at home without ending there."
            )),
        ],
        'text': (
            'مَّثَلُ الَّذِينَ يُنفِقُونَ أَمْوَالَهُمْ فِي سَبِيلِ اللَّهِ '
            'كَمَثَلِ حَبَّةٍ أَنبَتَتْ سَبْعَ سَنَابِلَ',
            'The example of those who spend their wealth in the way of Allah '
            'is like a seed which grows seven spikes.',
            '2:261',
            "The verse turns generosity into agriculture: the giver plants, "
            "Allah multiplies. The reward is not a subtraction from the "
            "giver's account but a harvest."
        ),
        'hadith': (
            'Every act of goodness is charity.',
            'Sahih al-Bukhari 6021',
            'H — sahih',
        ),
        'turn': (
            "Choose one regular gift this week — money, food or time — and "
            "make it repeatable. Give it without telling anyone. Then choose "
            "one non-financial act of goodness you can do daily: a smile, a "
            "lift, a phone call. Write both on a card and keep it where you "
            "will see it."
        ),
        'slip': (
            "**“Charity is only for the very rich.”** The Prophet ﷺ said the "
            "best charity is from a person of little means, and he counted a "
            "smile and the removal of harm as charity. The measure is not "
            "surplus wealth but a willing heart. A community where only the "
            "rich give has misunderstood both the right of the poor and the "
            "training of the giver."
        ),
        'practice': (
            "Set aside a small fixed amount each month before you spend on "
            "anything else, even if it is the price of one coffee. Give it to "
            "someone you know needs it, not to the loudest appeal. At the end "
            "of three months, review whether the habit survived; if it did "
            "not, make it smaller and start again."
        ),
        'recap': [
            'Zakat is obligatory; sadaqah is voluntary.',
            'The poor have a right in wealth, not merely a claim on pity.',
            'Charity multiplies like seed and does not decrease wealth.',
            'Secrecy protects dignity; reminding of the favour destroys it.',
            'Every act of goodness counts, beginning with those you support.',
        ],
        'check': [
            ('What are the eight categories of zakat in 9:60?',
             'The poor, the needy, those employed to collect it, those whose '
             'hearts are reconciled, the enslaved, the debtor, the cause of '
             'Allah and the stranded traveller.'),
            ('What does 2:261 compare charity to?',
             'A seed that grows seven spikes, each with a hundred grains.'),
            ('Why is giving in secret praised?',
             'It protects the recipient’s dignity and the giver’s intention '
             'from showing off.'),
        ],
        'key_terms': [
            ('Zakat', 'The obligatory annual charity on qualifying wealth.'),
            ('Sadaqah', 'Voluntary charity of any kind.'),
            ('Nisab', 'The minimum wealth threshold for zakat.'),
            ('Barakah', 'Blessing; increase that is not measured in quantity alone.'),
        ],
        'sources': [
            {'citation': 'Qur’an 2:261', 'kind': 'quran', 'grade': 'quran',
             'note': 'Charity as a seed that multiplies.'},
            {'citation': 'Qur’an 2:271–273', 'kind': 'quran', 'grade': 'quran',
             'note': 'Secrecy and the dignity of the poor.'},
            {'citation': 'Qur’an 9:60', 'kind': 'quran', 'grade': 'quran',
             'note': 'The categories of zakat.'},
            {'citation': 'Sahih al-Bukhari 6021', 'kind': 'hadith', 'grade': 'sahih',
             'note': 'Every good deed is charity.'},
        ],
        'quiz': [
            {
                'text': 'The difference between zakat and sadaqah is…',
                'options': ['zakat is obligatory, sadaqah is voluntary',
                            'zakat is voluntary, sadaqah is obligatory',
                            'they are identical',
                            'sadaqah is only for mosques'],
                'correct_index': 0,
                'explanation': 'Zakat is a fixed obligation; sadaqah covers all voluntary giving.',
                'section': 'A right, not a favour',
                'difficulty': 'easy',
            },
            {
                'text': 'Qur’an 2:261 compares charity to…',
                'options': ['a seed that grows seven spikes', 'a lamp',
                            'a mountain', 'a running river'],
                'correct_index': 0,
                'explanation': 'The image is multiplication through planting.',
                'section': 'The seed that multiplies',
                'difficulty': 'easy',
            },
            {
                'text': 'Which is better according to 2:271?',
                'options': ['Concealed charity to the poor', 'Public charity for fame',
                            'Charity followed by reminders', 'Giving only the worst goods'],
                'correct_index': 0,
                'explanation': 'Secrecy protects dignity and sincerity.',
                'section': 'Secrecy and dignity',
                'difficulty': 'medium',
            },
            {
                'text': 'What does 3:92 require of the giver?',
                'options': ['To give from what they love', 'To give only surplus',
                            'To give only money', 'To give only to relatives'],
                'correct_index': 0,
                'explanation': 'Righteousness is reached by spending what is dear, not what is discarded.',
                'section': 'What to give, and how much',
                'difficulty': 'medium',
            },
            {
                'text': 'Which act is counted as charity in the hadith?',
                'options': ['Every act of goodness', 'Only money',
                            'Only fasting', 'Only pilgrimage'],
                'correct_index': 0,
                'explanation': 'Bukhari 6021 widens charity to every good deed.',
                'section': 'What to give, and how much',
                'difficulty': 'medium',
            },
            {
                'text': 'A gift that humiliates the recipient is…',
                'options': ['damaged by the injury it carries',
                            'better than no gift',
                            'always acceptable',
                            'a sign of piety'],
                'correct_index': 0,
                'explanation': '2:263 prefers a kind word to charity followed by injury.',
                'section': 'A right, not a favour',
                'difficulty': 'hard',
            },
        ],
    },

    'Family in Islam': {
        'one_line': 'The household as a place of tranquillity, duty and mercy.',
        'objectives': [
            'Explain the Qur’anic purpose of marriage in 30:21.',
            'List the rights and responsibilities of spouses and children.',
            'Distinguish mercy and authority from control and violence.',
            'Choose one habit that strengthens your household this month.',
        ],
        'hook': (
            "The first school a child attends is the kitchen table. Before any "
            "mosque, madrasa or lecture, a person learns how to speak, how to "
            "apologise and how to treat someone weaker from the people they "
            "live with. Islam treats the household as a place of worship for "
            "that reason: it is where the religion is either believable or "
            "not."
        ),
        'beats': [
            ('Tranquillity, affection, mercy', (
                "“And of His signs is that He created for you from yourselves "
                "mates that you may find tranquillity in them; and He placed "
                "between you affection and mercy” (30:21). The verse names "
                "three gifts: *sakinah* (tranquillity), *mawaddah* (affection) "
                "and *rahmah* (mercy). A marriage that has none of the three "
                "has kept the contract and lost the sign.\\n\\n"
                "The Prophet ﷺ said, “The best of you is the best to his "
                "family” (Sunan al-Tirmidhi 3895). He helped with household "
                "work, was gentle with children and consulted his wives. The "
                "model is not a distant patriarch issuing orders; it is a "
                "person whose authority is exercised as care. The household is "
                "a school of mercy before it is a structure of rights."
            )),
            ('Rights and responsibilities', (
                "Marriage in Islam is a contract with moral content. The "
                "Qur'an commands kind treatment: “Live with them in kindness” "
                "(4:19), and gives both spouses rights: “And they have rights "
                "over you similar to your rights over them” (2:228). The "
                "husband's *qiwamah* (4:34) is traditionally understood as "
                "maintenance and protection, not ownership; the verse "
                "immediately ties it to spending and care.\\n\\n"
                "Consultation is the Sunnah. The Qur'an describes nursing and "
                "weaning by mutual agreement (2:233), and the Prophet ﷺ "
                "consulted his companions, including his wives, in matters of "
                "public weight. A household where one person never listens is "
                "not following the model. Authority that cannot be questioned "
                "is a monarchy, not a marriage."
            )),
            ('Children', (
                "“O you who have believed, protect yourselves and your "
                "families from a Fire” (66:6). Protection begins with example "
                "before instruction. The Prophet ﷺ told parents to teach "
                "children prayer by seven and to be gentle about it (Sunan "
                "Abu Dawud 495). He let his grandchildren climb on him during "
                "prayer, shortened the prayer when a child cried, and kissed "
                "children in public.\\n\\n"
                "Children need three things from a Muslim home: safety, "
                "structure and attention. Safety means no violence and no "
                "humiliation. Structure means clear limits and consistent "
                "examples. Attention means time, not only money. A child who "
                "sees a parent pray and apologise learns more than a child who "
                "hears a lecture about prayer. Favouritism between children is "
                "a wound the Prophet ﷺ warned against."
            )),
            ('The wider household', (
                "The household extends beyond the couple: parents, in-laws, "
                "relatives, stepchildren, orphans and the elderly. The Qur'an "
                "commands good treatment to parents, relatives, orphans, the "
                "needy and the neighbour (4:36), and the Prophet ﷺ said, "
                "“Whoever severs ties of kinship will not enter Paradise” "
                "(Sahih al-Bukhari 5984). Maintaining ties does not mean "
                "accepting abuse; it means refusing to let distance become "
                "hatred.\\n\\n"
                "Two errors damage Muslim families. The first is treating "
                "culture as religion: customs that give one person absolute "
                "authority or value sons above daughters. The second is "
                "treating religion as a private hobby: a person who is "
                "gentle at the mosque and harsh at home has inverted the "
                "order. The home is the first place the religion is tested, "
                "and the first place it should be visible."
            )),
        ],
        'text': (
            'وَمِنْ آيَاتِهِ أَنْ خَلَقَ لَكُم مِّنْ أَنفُسِكُمْ أَزْوَاجًا '
            'لِّتَسْكُنُوا إِلَيْهَا وَجَعَلَ بَيْنَكُم مَّوَدَّةً وَرَحْمَةً',
            'And of His signs is that He created for you from yourselves '
            'mates that you may find tranquillity in them; and He placed '
            'between you affection and mercy.',
            '30:21',
            "Marriage is called a sign of Allah, and its purpose is stated in "
            "three words: tranquillity, affection and mercy. Any arrangement "
            "that produces fear instead has contradicted the verse."
        ),
        'hadith': (
            'The best of you is the best to his family.',
            'Sunan al-Tirmidhi 3895',
            'H — hasan/sahih',
        ),
        'turn': (
            "Choose one habit that would make your home more merciful: "
            "greeting everyone when you enter, listening without interrupting "
            "for ten minutes, or apologising first after an argument. Practise "
            "it for thirty days and ask one family member whether they "
            "noticed."
        ),
        'slip': (
            "**“A man's authority means his word is final.”** The Qur'an ties "
            "authority to maintenance and care (4:34), and the Prophet ﷺ "
            "consulted his family and was described as the best to his "
            "household. Authority without consultation is custom, not "
            "religion. Violence in the home is never a model of mercy and is "
            "condemned by the Prophet's ﷺ example."
        ),
        'practice': (
            "This week, eat one meal a day together without screens. Ask each "
            "person one question and listen to the answer without correcting "
            "it. At the end of the week, write down one thing you learned "
            "about a family member that you did not know before."
        ),
        'recap': [
            'Marriage is a sign of Allah, with tranquillity, affection and mercy.',
            'Spouses have reciprocal rights; authority is tied to care.',
            'Children need safety, structure and attention.',
            'The household includes parents, relatives and the vulnerable.',
            'The best person is the best to their family.',
        ],
        'check': [
            ('What three gifts does 30:21 name?',
             'Tranquillity (sakinah), affection (mawaddah) and mercy (rahmah).'),
            ('How does the Qur’an describe the rights of spouses?',
             'They have rights similar to their rights over them, with kindness '
             '(2:228).'),
            ('What does the Prophet ﷺ say about the best person?',
             'The best of you is the best to his family (Tirmidhi 3895).'),
        ],
        'key_terms': [
            ('Sakinah', 'Tranquillity and settledness.'),
            ('Mawaddah', 'Affection and love.'),
            ('Rahmah', 'Mercy and compassion.'),
            ('Qiwamah', 'Responsibility and maintenance in marriage.'),
            ('Silat al-rahim', 'Maintaining ties of kinship.'),
        ],
        'sources': [
            {'citation': 'Qur’an 30:21', 'kind': 'quran', 'grade': 'quran',
             'note': 'The purpose of marriage.'},
            {'citation': 'Qur’an 4:19', 'kind': 'quran', 'grade': 'quran',
             'note': 'Kind treatment of spouses.'},
            {'citation': 'Qur’an 66:6', 'kind': 'quran', 'grade': 'quran',
             'note': 'Protecting the family from the Fire.'},
            {'citation': 'Sunan al-Tirmidhi 3895', 'kind': 'hadith', 'grade': 'hasan',
             'note': 'The best are best to their families.'},
        ],
        'quiz': [
            {
                'text': 'Which three gifts does 30:21 name?',
                'options': ['Tranquillity, affection and mercy',
                            'Wealth, status and children',
                            'Patience, silence and obedience',
                            'Food, clothing and shelter'],
                'correct_index': 0,
                'explanation': 'Sakinah, mawaddah and rahmah are the purpose of marriage.',
                'section': 'Tranquillity, affection, mercy',
                'difficulty': 'easy',
            },
            {
                'text': 'The Prophet ﷺ described the best person as the best to…',
                'options': ['his family', 'his neighbours', 'his students', 'his employees'],
                'correct_index': 0,
                'explanation': 'Tirmidhi 3895 makes the household the test of character.',
                'section': 'Tranquillity, affection, mercy',
                'difficulty': 'easy',
            },
            {
                'text': 'What does qiwamah in 4:34 traditionally mean?',
                'options': ['Responsibility and maintenance', 'Absolute ownership',
                            'Superiority in creation', 'Freedom from duties'],
                'correct_index': 0,
                'explanation': 'The verse ties it to spending and care, not domination.',
                'section': 'Rights and responsibilities',
                'difficulty': 'medium',
            },
            {
                'text': 'When should parents begin teaching children prayer?',
                'options': ['By seven, with gentleness', 'At eighteen',
                            'Only after puberty', 'Never'],
                'correct_index': 0,
                'explanation': 'The Sunnah advises teaching prayer from seven with gentleness.',
                'section': 'Children',
                'difficulty': 'medium',
            },
            {
                'text': 'What does “maintaining ties of kinship” require?',
                'options': ['Staying connected without accepting abuse',
                            'Obeying every relative',
                            'Living in the same house',
                            'Giving money to everyone'],
                'correct_index': 0,
                'explanation': 'The command is connection and kindness, not surrender to harm.',
                'section': 'The wider household',
                'difficulty': 'hard',
            },
            {
                'text': 'Which statement best summarises the lesson?',
                'options': ['The home is the first place the religion is tested',
                            'Religion is only for the mosque',
                            'Authority is the same as care',
                            'Children should not be consulted'],
                'correct_index': 0,
                'explanation': 'Character at home is the proof of character in public.',
                'section': 'The wider household',
                'difficulty': 'hard',
            },
        ],
    },

    'Neighbours and community': {
        'one_line': 'The person next door: rights, boundaries, and the small '
                    'habits that make a street human.',
        'objectives': [
            'Explain the Qur’anic command concerning neighbours in 4:36.',
            'List at least three rights of a neighbour.',
            'Apply the hadiths on harm, gifts and visiting to daily life.',
            'Balance privacy and helpfulness across faith and culture.',
        ],
        'hook': (
            "You can live next to someone for ten years and know only the "
            "sound of their door. Islam treats that distance as a failure of "
            "worship, not a private preference. The neighbour is the person "
            "Allah placed close enough to need you. The Prophet ﷺ was so "
            "insistent that Aisha thought he would make the neighbour an "
            "heir."
        ),
        'beats': [
            ('The command', (
                "“Worship Allah and associate nothing with Him, and to parents "
                "do good, and to relatives, orphans, the needy, the near "
                "neighbour, the neighbour farther away, the companion at your "
                "side, the traveller…” (4:36). The verse names the near and "
                "the far neighbour, which the scholars explain as the one who "
                "lives close and the one who is a stranger, or the neighbour "
                "who is a relative and the one who is not.\\n\\n"
                "The Prophet ﷺ said, “Jibril kept advising me about the "
                "neighbour until I thought he would make him an heir” (Sahih "
                "al-Bukhari 6014). The exaggeration is the point: the "
                "neighbour's right is not a minor courtesy. It is a repeated "
                "command from revelation, and it does not depend on the "
                "neighbour's religion or usefulness."
            )),
            ('Not harming', (
                "The minimum right is safety: your neighbour should be safe "
                "from your tongue, your noise, your rubbish and your building "
                "work. The Prophet ﷺ said, “Whoever believes in Allah and the "
                "Last Day, let him not harm his neighbour” (Sahih al-Bukhari "
                "6018). He also said that a person whose neighbour is not safe "
                "from his harm will not enter Paradise (Sahih Muslim 46).\\n\\n"
                "Harm is often small and repeated: parking across a drive, "
                "music at midnight, leaving bins in the shared hallway, "
                "letting a dog frighten children. The Sunnah does not require "
                "heroic gestures; it requires attention. If your neighbour "
                "has to ask you three times to stop, the problem is no longer "
                "the noise. It is the disregard."
            )),
            ('Giving and visiting', (
                "Beyond not harming, the neighbour has a claim on generosity. "
                "Aisha asked the Prophet ﷺ about two neighbours and which one "
                "she should give to; he said, “The one whose door is nearer to "
                "you” (Sahih al-Bukhari 6020). Gifts do not need to be large: "
                "a plate of food, a bag of fruit, a tool lent and returned. "
                "The point is the relationship, not the value.\\n\\n"
                "Visiting the sick, checking on the elderly and sharing "
                "celebrations are part of the same command. The Prophet ﷺ "
                "visited a Jewish boy who was ill and a Jewish neighbour; the "
                "example is clear that care crosses community boundaries. "
                "Inviting a neighbour to eat is not a conversion strategy. It "
                "is a duty of neighbourhood, and the invitation should be "
                "honest about both welcome and belief."
            )),
            ('Community beyond the street', (
                "The same ethic scales. A mosque that ignores its immediate "
                "neighbours — parking, noise, rubbish — has misunderstood its "
                "own message. A Muslim community that helps its own poor but "
                "ignores the food bank down the road has narrowed the "
                "Qur'an's “neighbour farther away.” The verse lists the "
                "companion at your side and the traveller too: the circle is "
                "wider than the family.\\n\\n"
                "Boundaries are part of the ethic. Privacy is a right; "
                "gossip about a neighbour's marriage or income is a harm, not "
                "community. Help should be offered, not imposed. The balance "
                "is the Prophetic middle: close enough to be useful, "
                "respectful enough to be trusted."
            )),
        ],
        'text': (
            'وَاعْبُدُوا اللَّهَ وَلَا تُشْرِكُوا بِهِ شَيْئًا ۖ وَبِالْوَالِدَيْنِ '
            'إِحْسَانًا وَبِذِي الْقُرْبَىٰ وَالْيَتَامَىٰ وَالْمَسَاكِينِ '
            'وَالْجَارِ ذِي الْقُرْبَىٰ وَالْجَارِ الْجُنُبِ',
            'Worship Allah and associate nothing with Him, and to parents do '
            'good, and to relatives, orphans, the needy, the near neighbour '
            'and the neighbour farther away.',
            '4:36',
            "The verse places the neighbour in a list that begins with the "
            "worship of Allah. Good neighbourhood is not social nicety; it is "
            "part of the command."
        ),
        'hadith': (
            'Jibril kept advising me about the neighbour until I thought he '
            'would make him an heir.',
            'Sahih al-Bukhari 6014',
            'H — sahih',
        ),
        'turn': (
            "Learn your neighbour's name this week if you do not know it. Do "
            "one small thing that makes their day easier without being asked: "
            "bring in a bin, share food, or move your car. Then do it again "
            "next month. Neighbourhood is built by repetition."
        ),
        'slip': (
            "**“My neighbour's religion means I owe them nothing.”** The Qur'an "
            "commands good treatment to the near and far neighbour without "
            "making it conditional on faith, and the Prophet ﷺ visited and "
            "gave to non-Muslim neighbours. The duty is based on proximity "
            "and humanity, not on agreement. A Muslim's character should make "
            "the street better, not more divided."
        ),
        'practice': (
            "Make a list of the four nearest homes to yours. Beside each, "
            "write one thing you know about the people and one thing you could "
            "offer. Do one of those things this month. If you do not know "
            "anything about them, the first task is to introduce yourself."
        ),
        'recap': [
            'The Qur’an commands good treatment to near and far neighbours.',
            'The minimum right is safety from harm.',
            'Gifts, visits and checking on the elderly are part of the right.',
            'Care crosses religious and cultural boundaries.',
            'Privacy and boundaries are part of good neighbourhood.',
        ],
        'check': [
            ('What does 4:36 command concerning neighbours?',
             'Good treatment to the near neighbour and the neighbour farther '
             'away, alongside parents and relatives.'),
            ('What is the minimum right of a neighbour?',
             'To be safe from your tongue, noise, rubbish and harm.'),
            ('How did the Prophet ﷺ treat non-Muslim neighbours?',
             'He visited them, gave to them and accepted their invitations, '
             'while remaining clear about belief.'),
        ],
        'key_terms': [
            ('Jar', 'Neighbour.'),
            ('Adab al-jiwar', 'The etiquette and rights of neighbourhood.'),
            ('Silat al-rahim', 'Maintaining ties of kinship.'),
            ('Ummah', 'The wider community of believers.'),
        ],
        'sources': [
            {'citation': 'Qur’an 4:36', 'kind': 'quran', 'grade': 'quran',
             'note': 'The rights of neighbours.'},
            {'citation': 'Qur’an 2:83', 'kind': 'quran', 'grade': 'quran',
             'note': 'Good treatment of relatives, orphans and the needy.'},
            {'citation': 'Sahih al-Bukhari 6014', 'kind': 'hadith', 'grade': 'sahih',
             'note': 'Jibril’s advice about the neighbour.'},
            {'citation': 'Sahih al-Bukhari 6018', 'kind': 'hadith', 'grade': 'sahih',
             'note': 'Do not harm the neighbour.'},
        ],
        'quiz': [
            {
                'text': 'Qur’an 4:36 names which two kinds of neighbour?',
                'options': ['The near and the farther away', 'The rich and the poor',
                            'The Muslim and the non-Muslim only', 'The old and the young'],
                'correct_index': 0,
                'explanation': 'The verse covers proximity, not only shared faith.',
                'section': 'The command',
                'difficulty': 'easy',
            },
            {
                'text': 'The minimum right of a neighbour is…',
                'options': ['safety from harm', 'a daily meal',
                            'a share of inheritance', 'a place in the mosque'],
                'correct_index': 0,
                'explanation': 'The hadiths begin with not harming the neighbour.',
                'section': 'Not harming',
                'difficulty': 'easy',
            },
            {
                'text': 'Who did the Prophet ﷺ say should receive a gift when two neighbours ask?',
                'options': ['The one whose door is nearer', 'The richer one',
                            'The one who asks first', 'The one who is a relative'],
                'correct_index': 0,
                'explanation': 'Bukhari 6020 gives priority to the nearer door.',
                'section': 'Giving and visiting',
                'difficulty': 'medium',
            },
            {
                'text': 'How did the Prophet ﷺ treat a sick Jewish boy?',
                'options': ['He visited him', 'He ignored him',
                            'He sent him away', 'He only prayed for him from afar'],
                'correct_index': 0,
                'explanation': 'The example shows care across religious boundaries.',
                'section': 'Giving and visiting',
                'difficulty': 'medium',
            },
            {
                'text': 'Which act is a harm, not community?',
                'options': ['Gossiping about a neighbour’s marriage',
                            'Sharing food', 'Checking on the elderly',
                            'Lending a tool'],
                'correct_index': 0,
                'explanation': 'Privacy is a right; gossip damages trust.',
                'section': 'Community beyond the street',
                'difficulty': 'medium',
            },
            {
                'text': 'What is the best summary of the lesson?',
                'options': ['Neighbourhood is a command fulfilled through small, repeated care',
                            'Neighbours are owed nothing unless they are Muslim',
                            'Only gifts count as good neighbourliness',
                            'Privacy means never speaking'],
                'correct_index': 0,
                'explanation': 'The Sunnah builds neighbourhood through attention and consistency.',
                'section': 'Community beyond the street',
                'difficulty': 'hard',
            },
        ],
    },

    'Honesty in trade': {
        'one_line': 'Why the market is a place of worship, and the three '
                    'lies that ruin it.',
        'objectives': [
            'Explain the Qur’anic command to give full measure (17:35).',
            'Describe the Prophet’s ﷺ rules on truthful description and hidden defects.',
            'Identify interest and exploitation as harms beyond the contract.',
            'Apply honesty to an online sale or a modern workplace.',
        ],
        'hook': (
            "A shopkeeper's scale is a small altar. It decides whether the "
            "buyer receives what they paid for, and whether the seller sleeps "
            "with a clear conscience. The Qur'an treats short measure as a "
            "cosmic offence, not a clever margin: “Woe to those who give "
            "short measure” (83:1). The market is one of the places where "
            "faith becomes visible."
        ),
        'beats': [
            ('The scale as a moral instrument', (
                "“And give full measure when you measure, and weigh with an "
                "even balance. That is the best way and best in result” "
                "(17:35). The command is not only about grain. It covers "
                "hours worked, goods described, promises made and quality "
                "delivered. The Prophet ﷺ was known as *al-Amin*, the "
                "trustworthy, before he was known as a prophet; his trade "
                "reputation was the first sermon many Makkans heard.\\n\\n"
                "The Qur'an condemns the merchant who takes full measure but "
                "gives short measure (83:1–3), and commands, “Do not consume "
                "the property of one another unjustly” (2:188). The market is "
                "not a morality-free zone. A contract can be legal and still "
                "be unjust; the law sets the floor, and taqwa sets the "
                "ceiling."
            )),
            ('Truthful description', (
                "The Prophet ﷺ said, “Whoever cheats is not one of us” (Sahih "
                "Muslim 102). The statement is severe because cheating "
                "destroys the trust on which every market depends. Hiding a "
                "defect, exaggerating a benefit, using fake reviews or "
                "misleading photos are all forms of the same lie. The seller "
                "who says “I do not know” when they do not know is more "
                "trustworthy than the one who invents an answer.\\n\\n"
                "Islam also forbids *gharar* — excessive uncertainty in a "
                "sale — because it invites exploitation. The rules differ in "
                "detail between schools, but the principle is stable: both "
                "parties should know what they are exchanging. Online trade "
                "does not change the principle; it only changes the medium. "
                "A listing that hides the faults of a used phone is the same "
                "short measure as a rigged scale."
            )),
            ('Interest and exploitation', (
                "The Qur'an forbids *riba*, usually translated as interest, "
                "and describes it as a system that concentrates wealth while "
                "pretending to be trade (2:275–279). The prohibition is not "
                "a technicality about percentages; it is a rejection of "
                "guaranteed gain without shared risk. The details of modern "
                "finance require scholarly judgement, but the direction is "
                "clear: money should not breed money at the expense of the "
                "vulnerable.\\n\\n"
                "Exploitation also appears in wages and conditions. The "
                "Prophet ﷺ said, “Give the worker his wage before his sweat "
                "dries” (Sunan Ibn Majah 2443, graded hasan), and he forbade "
                "withholding the price of labour. A Muslim employer who "
                "delays wages, overloads staff or hides unsafe conditions has "
                "broken the same command as the merchant with the rigged "
                "scale."
            )),
            ('The trustworthy merchant', (
                "The Prophet ﷺ said, “The truthful, trustworthy merchant will "
                "be with the prophets, the truthful and the martyrs” (Sunan "
                "al-Tirmidhi 1209, graded hasan). The image is striking: trade "
                "is not a second-class vocation. A person who buys and sells "
                "honestly is doing work that belongs beside the highest "
                "callings. The market can be a place of worship when the "
                "scale is just and the tongue is true.\\n\\n"
                "Three habits make that possible. Write down what you agreed. "
                "Describe what you sell as you would want it described to you. "
                "And when you make a mistake, correct it before you are "
                "asked. Reputation is built slowly and lost quickly; the "
                "Prophet's ﷺ title took decades to earn and one dishonest "
                "deal would have ended it."
            )),
        ],
        'text': (
            'وَأَوْفُوا الْكَيْلَ إِذَا كِلْتُمْ وَزِنُوا بِالْقِسْطَاسِ '
            'الْمُسْتَقِيمِ ۚ ذَٰلِكَ خَيْرٌ وَأَحْسَنُ تَأْوِيلًا',
            'And give full measure when you measure, and weigh with an even '
            'balance. That is the best [way] and best in result.',
            '17:35',
            "The verse treats honest measurement as a path to a good outcome, "
            "not only a legal duty. The market is a moral space, and the scale "
            "is one of its instruments."
        ),
        'hadith': (
            'Whoever cheats is not one of us.',
            'Sahih Muslim 102',
            'H — sahih',
        ),
        'turn': (
            "Review one recent sale, purchase or work agreement. Ask three "
            "questions: was everything described truthfully, was the price "
            "fair, and did I deliver what I promised? If you find a defect, "
            "correct it this week. If you find none, write down the standard "
            "you used so you can repeat it."
        ),
        'slip': (
            "**“If the buyer does not ask, I do not have to tell.”** The "
            "Prophet ﷺ condemned cheating, not only lying when asked. Hiding "
            "a defect is a form of deception even if the contract is legally "
            "enforceable. The standard is not what you can get away with; it "
            "is what you would want done to you."
        ),
        'practice': (
            "For one month, keep a small ledger of promises: what you said you "
            "would deliver, to whom, and when. Tick each one when it is done. "
            "At the end of the month, note which promise you most often "
            "delay, and change the way you make promises."
        ),
        'recap': [
            'The Qur’an commands full measure and an even balance.',
            'Cheating includes hidden defects and misleading descriptions.',
            'Interest and exploitation concentrate wealth and damage trust.',
            'Workers must be paid fairly and promptly.',
            'The truthful merchant is honoured among the righteous.',
        ],
        'check': [
            ('What does 17:35 command?',
             'To give full measure and weigh with an even balance.'),
            ('What is gharar?',
             'Excessive uncertainty in a sale; it is forbidden because it '
             'invites exploitation.'),
            ('What did the Prophet ﷺ say about paying workers?',
             'Give the worker his wage before his sweat dries (Ibn Majah 2443).'),
        ],
        'key_terms': [
            ('Amanah', 'Trustworthiness; the quality of the trustworthy.'),
            ('Gharar', 'Excessive uncertainty in a transaction.'),
            ('Riba', 'Interest or usury; forbidden in the Qur’an.'),
            ('Mu’amalat', 'Commercial and social transactions.'),
        ],
        'sources': [
            {'citation': 'Qur’an 17:35', 'kind': 'quran', 'grade': 'quran',
             'note': 'Full measure and even balance.'},
            {'citation': 'Qur’an 83:1–3', 'kind': 'quran', 'grade': 'quran',
             'note': 'Woe to those who give short measure.'},
            {'citation': 'Sahih Muslim 102', 'kind': 'hadith', 'grade': 'sahih',
             'note': 'Whoever cheats is not one of us.'},
            {'citation': 'Sunan al-Tirmidhi 1209', 'kind': 'hadith', 'grade': 'hasan',
             'note': 'The trustworthy merchant’s reward.'},
        ],
        'quiz': [
            {
                'text': 'Which verse commands full measure and an even balance?',
                'options': ['17:35', '2:275', '83:1', '4:36'],
                'correct_index': 0,
                'explanation': '17:35 states the command; 83:1–3 pronounces woe on those who short-change.',
                'section': 'The scale as a moral instrument',
                'difficulty': 'easy',
            },
            {
                'text': 'What did the Prophet ﷺ say about cheating?',
                'options': ['Whoever cheats is not one of us', 'It is disliked only',
                            'It is allowed in trade', 'It is a minor sin'],
                'correct_index': 0,
                'explanation': 'Muslim 102 is explicit and severe.',
                'section': 'Truthful description',
                'difficulty': 'easy',
            },
            {
                'text': 'Gharar means…',
                'options': ['excessive uncertainty in a sale', 'a fair profit',
                            'a written contract', 'a hidden defect'],
                'correct_index': 0,
                'explanation': 'Gharar is uncertainty that invites exploitation.',
                'section': 'Truthful description',
                'difficulty': 'medium',
            },
            {
                'text': 'Why is riba forbidden?',
                'options': ['It guarantees gain without shared risk and harms the vulnerable',
                            'It is difficult to calculate',
                            'It is a modern invention',
                            'It is only forbidden for the rich'],
                'correct_index': 0,
                'explanation': 'The Qur’an presents riba as unjust concentration, not a technical error.',
                'section': 'Interest and exploitation',
                'difficulty': 'medium',
            },
            {
                'text': 'How should a worker be treated?',
                'options': ['Paid promptly and fairly', 'Paid only if the business profits',
                            'Paid after a year', 'Paid in goods only'],
                'correct_index': 0,
                'explanation': 'The hadith commands payment before the sweat dries.',
                'section': 'Interest and exploitation',
                'difficulty': 'medium',
            },
            {
                'text': 'A used phone has a hidden fault. The seller does not mention it. This is…',
                'options': ['cheating even if the buyer does not ask',
                            'honest because the buyer should inspect',
                            'allowed if the price is low',
                            'a valid custom'],
                'correct_index': 0,
                'explanation': 'Concealment of a defect is deception, not smart selling.',
                'section': 'Truthful description',
                'difficulty': 'hard',
            },
        ],
    },

    'Kindness to parents': {
        'one_line': 'The command that comes right after worship: honour, '
                    'patience and the long goodbye.',
        'objectives': [
            'Explain the command to honour parents in 17:23–24.',
            'List practical duties toward parents in different stages of life.',
            'Handle disagreement with parents without disrespect.',
            'Care for elderly parents and honour them after death.',
        ],
        'hook': (
            "The Qur'an pairs the command to worship Allah alone with the "
            "command to treat parents well. Not a suggestion, not a cultural "
            "preference: the same verse. And it names the hardest moment "
            "first — the moment when a parent is old, slow and difficult, and "
            "the child is tired. “Do not say to them, 'Uff.'”"
        ),
        'beats': [
            ('The command next to tawhid', (
                "“And your Lord has decreed that you not worship except Him, "
                "and to parents, good treatment. Whether one or both of them "
                "reach old age while with you, say not to them [so much as] "
                "'uff,' and do not repel them but speak to them a noble word” "
                "(17:23). The verse does not say “if they deserve it.” It "
                "commands honour as a response to existence itself.\\n\\n"
                "The Qur'an also describes the mother's labour and nursing "
                "(31:14; 46:15), and the Prophet ﷺ put the mother first three "
                "times when asked who deserves the best companionship, then "
                "the father (Sahih al-Bukhari 5971). The command is not a "
                "reward for perfect parenting. It is a duty of gratitude for "
                "the life you were given."
            )),
            ('What honour looks like', (
                "Honour is practical before it is emotional. Speak to them "
                "with respect, even when you disagree. Visit them, call them, "
                "and include them in decisions that concern them. Provide for "
                "them when they are in need. Do not roll your eyes, raise your "
                "voice or dismiss their experience as irrelevant. The verse "
                "says “a noble word,” which includes the tone as well as the "
                "content.\\n\\n"
                "The Prophet ﷺ said, “The pleasure of the Lord is in the "
                "pleasure of the parent, and the anger of the Lord is in the "
                "anger of the parent” (Sunan al-Tirmidhi 1899, graded hasan). "
                "That does not mean parents are infallible or that obedience "
                "is absolute. It means the relationship carries weight in "
                "the sight of Allah, and careless contempt is not a small "
                "thing."
            )),
            ('When parents are difficult', (
                "Some parents are absent, ill, controlling or abusive. The "
                "command to honour does not require a child to endure harm or "
                "to obey in sin. The principle is clear: “There is no "
                "obedience to creation in disobedience to the Creator” "
                "(Sahih al-Bukhari 7257). A person may need distance for "
                "safety, and that distance can be maintained with dignity.\\n\\n"
                "The harder work is refusing to let pain become contempt. You "
                "can set a boundary and still speak kindly. You can disagree "
                "and still visit. You can protect your children and still "
                "honour the grandparents who are safe to see. The Qur'an's "
                "command is not a demand for denial; it is a demand for a "
                "manner that does not add cruelty to injury."
            )),
            ('The long goodbye', (
                "Elderly parents return the relationship to its beginning: "
                "they need help with the things they once helped you with. "
                "Patience is the worship of this stage. The Qur'an says, “And "
                "lower to them the wing of humility out of mercy and say, 'My "
                "Lord, have mercy upon them as they brought me up when I was "
                "small'” (17:24). The du'a is a recognition that you are now "
                "the adult and they are dependent.\\n\\n"
                "After death, honour continues: pray for them, give charity on "
                "their behalf, fulfil their promises and honour their friends. "
                "The Prophet ﷺ said, “The best of acts is to honour the "
                "friends of one's father” (Sahih Muslim 2552). The relationship "
                "does not end at the grave; it changes form."
            )),
        ],
        'text': (
            'وَقَضَىٰ رَبُّكَ أَلَّا تَعْبُدُوا إِلَّا إِيَّاهُ وَبِالْوَالِدَيْنِ '
            'إِحْسَانًا ۚ إِمَّا يَبْلُغَنَّ عِندَكَ الْكِبَرَ أَحَدُهُمَا أَوْ '
            'كِلَاهُمَا فَلَا تَقُل لَّهُمَا أُفٍّ',
            'And your Lord has decreed that you not worship except Him, and '
            'to parents, good treatment. Whether one or both of them reach '
            'old age with you, say not to them [so much as], “uff.”',
            '17:23',
            "The verse joins the rights of Allah to the rights of parents and "
            "names the smallest sound of contempt as forbidden. Kindness is "
            "measured at the point of irritation."
        ),
        'hadith': (
            'A man asked, “Who is most deserving of my good companionship?” '
            'The Prophet ﷺ said, “Your mother,” three times, then “your '
            'father.”',
            'Sahih al-Bukhari 5971',
            'H — sahih',
        ),
        'turn': (
            "Call or visit your parents this week without asking for anything. "
            "Ask one question about their life before you were born and listen "
            "to the whole answer. If your parents have died, call one of their "
            "friends and ask about them. Write down one thing you learned."
        ),
        'slip': (
            "**“Honouring parents means obeying them in everything.”** The "
            "Prophet ﷺ said there is no obedience to creation in disobedience "
            "to the Creator. Honour is not absolute compliance. A parent "
            "cannot command a sin, and a child may need boundaries for safety. "
            "What the command forbids is contempt, neglect and cruelty — not "
            "honest disagreement."
        ),
        'practice': (
            "Make a list of three practical things your parents need this "
            "month: a visit, a payment, a phone call, help with a form. Do "
            "one this week. If they are far away, arrange a regular call and "
            "put it in your calendar. If they have died, give charity for "
            "them and pray for them by name."
        ),
        'recap': [
            'Honouring parents is commanded alongside the worship of Allah.',
            'The mother is given special mention in the hadith.',
            'Honour is shown through speech, service, visits and provision.',
            'There is no obedience to parents in sin; boundaries can be merciful.',
            'Honour continues after death through prayer, charity and their friends.',
        ],
        'check': [
            ('What does 17:23 forbid even when parents are old and difficult?',
             'Even the smallest expression of contempt — “uff” — and harsh '
             'speech.'),
            ('Whom did the Prophet ﷺ name first when asked who deserves the best companionship?',
             'The mother, three times, then the father.'),
            ('How can a child honour parents after their death?',
             'Pray for them, give charity on their behalf, fulfil their '
             'promises and honour their friends.'),
        ],
        'key_terms': [
            ('Birr al-walidayn', 'Kindness and dutifulness to parents.'),
            ('Ihsan', 'Excellence and beauty in conduct.'),
            ('Silat al-rahim', 'Maintaining family ties.'),
            ('Du’a', 'Supplication.'),
        ],
        'sources': [
            {'citation': 'Qur’an 17:23–24', 'kind': 'quran', 'grade': 'quran',
             'note': 'The command to honour parents.'},
            {'citation': 'Qur’an 31:14', 'kind': 'quran', 'grade': 'quran',
             'note': 'The mother’s hardship.'},
            {'citation': 'Sahih al-Bukhari 5971', 'kind': 'hadith', 'grade': 'sahih',
             'note': 'The mother first.'},
            {'citation': 'Sahih Muslim 2552', 'kind': 'hadith', 'grade': 'sahih',
             'note': 'Honouring the friends of one’s father.'},
        ],
        'quiz': [
            {
                'text': 'In 17:23, the command to honour parents comes immediately after…',
                'options': ['the command to worship Allah alone', 'the command to fast',
                            'the command to give zakat', 'the command to migrate'],
                'correct_index': 0,
                'explanation': 'The verse pairs tawhid with good treatment of parents.',
                'section': 'The command next to tawhid',
                'difficulty': 'easy',
            },
            {
                'text': 'Whom did the Prophet ﷺ name first as most deserving of companionship?',
                'options': ['The mother', 'The father', 'The teacher', 'The neighbour'],
                'correct_index': 0,
                'explanation': 'He said “your mother” three times, then “your father.”',
                'section': 'The command next to tawhid',
                'difficulty': 'easy',
            },
            {
                'text': 'What does the verse forbid even in old age?',
                'options': ['Saying “uff” or repelling them', 'Disagreeing',
                            'Living far away', 'Asking questions'],
                'correct_index': 0,
                'explanation': 'The smallest sound of contempt is named as forbidden.',
                'section': 'What honour looks like',
                'difficulty': 'medium',
            },
            {
                'text': 'When may a child disobey a parent?',
                'options': ['When the parent commands a sin', 'Never',
                            'When the parent is old', 'When the child is tired'],
                'correct_index': 0,
                'explanation': 'There is no obedience to creation in disobedience to the Creator.',
                'section': 'When parents are difficult',
                'difficulty': 'medium',
            },
            {
                'text': 'How can honour continue after a parent dies?',
                'options': ['Prayer, charity and honouring their friends',
                            'Only mourning', 'Only visiting the grave',
                            'Nothing can be done'],
                'correct_index': 0,
                'explanation': 'The Sunnah names ongoing charity, prayer and honouring their friends.',
                'section': 'The long goodbye',
                'difficulty': 'medium',
            },
            {
                'text': 'A parent is abusive. What does the lesson advise?',
                'options': ['Protect yourself and keep a respectful boundary',
                            'Endure harm without limits',
                            'Respond with contempt',
                            'Abandon all contact forever'],
                'correct_index': 0,
                'explanation': 'Safety and dignity can coexist with the command to honour.',
                'section': 'When parents are difficult',
                'difficulty': 'hard',
            },
        ],
    },
}
