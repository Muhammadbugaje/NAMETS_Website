"""Lessons added after the first six levels, and one rewritten lesson.

Written from: Umm Muhammad, An Introduction to Tajweed (Dar Abul-Qasim, 2015);
John Hunwick, Arabic Literature of Africa: Project and Publication (Northwestern
University, 2005); Ebrahim Noor, Sirah of Muhammad, vol. 1 (Islamic Academy of
Coventry, 2023); The Testimony of Faith: a Summary of La ilaha illallah; and
Bilal Philips, The Fundamentals of Tawheed. The wording here is our own.
"""


def _q(text, options, correct, why, section, difficulty='medium'):
    # Written with the answer first; move it so that its place gives nothing away.
    answer, place = options[correct], len(text) % len(options)
    options = [o for o in options if o != answer]
    options.insert(place, answer)
    return {'text': text, 'options': options, 'correct_index': place,
            'explanation': why, 'section': section, 'difficulty': difficulty}


def _s(citation, kind='book', grade='scholarly', note=''):
    return {'citation': citation, 'kind': kind, 'grade': grade, 'url': '', 'note': note}


_TAJWEED = _s('Umm Muhammad, An Introduction to Tajweed, 2nd ed. (Dar Abul-Qasim, 2015)',
              note='The short handbook this lesson follows, for the recitation of Hafs from Asim.')

PACKS = {
    'Tajweed basics': {
        'one_line': 'Tajweed gives every letter its place and its quality, so that the words of Allah are heard as they were taught.',
        'objectives': [
            'Name the five areas of speech and the seventeen points the letters come from.',
            'Tell a heavy letter from a light one, and say when laam and raa change.',
            'Recognise the five letters of qalqalah and make them bounce.',
            'Stop at the end of a verse correctly.',
        ],
        'hook': 'Say the English word "car", then the Arabic قَلْب (heart) and كَلْب (dog). If your q and your k sound the same, you have just said "dog" for "heart". Tajweed begins there, with one letter in its right place.',
        'beats': [
            ('What tajweed is', 'The word means to do something well. For the Qur\'an it means giving each letter its right, from the place it comes from and with the qualities that belong to it. Allah tells His Messenger ﷺ to recite "with measured recitation" (73:4), slowly and clearly.\n\nTajweed is learned by ear. A book can tell you where a sound is made, but only a teacher can tell you whether you made it. Use this lesson to understand what your teacher corrects.'),
            ('Where the letters come from', 'The place a letter comes from is its **makhraj** (plural **makharij**). Many scholars count seventeen, in five areas:\n\n- **The open space of the mouth and throat (al-jawf):** the long vowels aa, oo and ee.\n- **The throat (al-halq), three places:** deepest ء and ه, middle ع and ح, nearest the mouth غ and خ.\n- **The tongue (al-lisan), ten places:** among them ق at the very back, ك a little forward of it, ج ش ي at the middle, ض from the side against the upper molars, and ط د ت at the roots of the upper front teeth.\n- **The lips (ash-shafatan), two places:** ف from the lower lip and the upper teeth, and ب م و from both lips.\n- **The nasal passage (al-khayshum):** the humming sound called ghunnah, which belongs to ن and م.\n\nTo feel where a letter lives, put a hamzah before it and stop on it: أَقْ, أَصْ, أَحْ.'),
            ('Heavy and light letters', 'Two letters can share a place and still differ in quality. ط and ت come from the same point. ط is heavy because the back of the tongue rises, and ت is light because it stays low.\n\nSeven letters are always heavy: خ ص ض غ ط ق ظ. Students remember them by the phrase خُصَّ ضَغْطٍ قِظْ. The others are light, with two that change:\n\n- **Laam** is light, except in the name of Allah. There it is heavy after a fathah or dammah, and light after a kasrah, as in بِسْمِ اللَّهِ.\n- **Raa** is heavy with a fathah or dammah and light with a kasrah. With a sukoon, look at the vowel before it. In لَبِٱلۡمِرۡصَادِ (89:14) it stays heavy, because a heavy letter follows.\n\nThe long alif follows the letter before it: heavy after a heavy letter, light after a light one.'),
            ('The bounce, and how to stop', 'Five letters are released with a small bounce when they carry a sukoon: ق ط ب ج د, gathered in the phrase قُطْبُ جَدٍّ. This is **qalqalah**. It is light in the middle of a word and stronger when you stop on the letter, as at the end of each verse of Surah al-Ikhlas and Surah al-Falaq.\n\nWhen you stop on a word, drop its last short vowel. الْفَلَقِ becomes الْفَلَقْ. The tanween of fathah becomes a long alif, so سَرَابًا (78:20) ends in "aa". The round ة becomes a soft h.\n\nThe next two lessons take the rules you meet most often: noon and meem, then the long vowels.'),
        ],
        'text': ('أَوۡ زِدۡ عَلَيۡهِ وَرَتِّلِ ٱلۡقُرۡءَانَ تَرۡتِيلًا', 'Or add to it, and recite the Qur\'an with measured recitation.', '73:4',
                 'The command is to take the recitation slowly enough for each word to be heard.'),
        'hadith': ('The one who is skilled in reciting the Qur\'an is with the noble, obedient scribes, and the one who stumbles over it and finds it hard has two rewards.',
                   'Sahih al-Bukhari 4937; Sahih Muslim 798', 'H, sahih'),
        'turn': 'If you stumble, this hadith is about you, and it promises you two rewards. Do not wait for a beautiful voice before you start. Choose a teacher, accept being corrected, and keep coming back.',
        'slip': 'Some people think tajweed is a tune. The tune is optional. Tajweed is about the letters, and a plain voice with correct letters is better than a beautiful one that changes them.',
        'practice': 'Recite Surah al-Ikhlas and Surah al-Falaq each day this week. Listen to the verse in the Quran reader first, then record yourself and compare. Listen only for the bounce on the last letter of each verse.',
        'recap': [
            'Tajweed means giving each letter its place and its quality.',
            'Many scholars count seventeen makharij in five areas.',
            'Seven letters are always heavy: خ ص ض غ ط ق ظ.',
            'Five letters bounce with a sukoon: ق ط ب ج د.',
            'It is learned from a teacher, by listening and repeating.',
        ],
        'check': [
            ('Why do ط and ت sound different if they share a place?', 'Their qualities differ. ط is heavy, with the back of the tongue raised, and ت is light.'),
            ('When is the laam in the name of Allah light?', 'When the sound before it is a kasrah, as in بِسْمِ اللَّهِ.'),
            ('What happens to سَرَابًا when you stop on it?', 'The tanween of fathah becomes a long alif held for two counts.'),
        ],
        'key_terms': [
            ('Makhraj', 'The place in the mouth, throat, lips or nose that a letter comes from. Plural makharij.'),
            ('Sifah', 'A quality of a letter, such as heaviness. Plural sifat.'),
            ('Tafkheem and tarqeeq', 'Making a letter heavy, and making it light.'),
            ('Qalqalah', 'The small bounce on ق ط ب ج د when they carry a sukoon.'),
            ('Ghunnah', 'The humming sound from the nose that belongs to noon and meem.'),
        ],
        'sources': [_s("Qur'an 73:4", 'quran', 'quran', 'The command to recite with measure.'),
                    _s('Sahih al-Bukhari 4937; Sahih Muslim 798', 'hadith', 'sahih', 'The skilled reciter and the one who finds it hard.'), _TAJWEED],
        'quiz': [
            _q('How many makharij do many scholars of tajweed count?', ['Seventeen', 'Seven', 'Fourteen', 'Twenty-eight'], 0, 'They are usually counted as seventeen, in five areas.', 'Where the letters come from', 'easy'),
            _q('Which group of letters comes from the throat?', ['ء ه ع ح غ خ', 'ب م و ف', 'ط د ت', 'ج ش ي'], 0, 'The throat has three places with two letters each.', 'Where the letters come from'),
            _q('Which letters are always heavy?', ['خ ص ض غ ط ق ظ', 'ق ط ب ج د', 'ي ر م ل و ن', 'ا و ي'], 0, 'These seven raise the back of the tongue.', 'Heavy and light letters'),
            _q('In بِسْمِ اللَّهِ, how is the laam of Allah said?', ['Light, because a kasrah comes before it', 'Heavy, because it is the name of Allah', 'It is silent', 'With a bounce'], 0, 'After a kasrah the laam is light.', 'Heavy and light letters'),
            _q('Which of these letters takes qalqalah when it carries a sukoon?', ['د', 'س', 'ن', 'ل'], 0, 'The five letters are ق ط ب ج د.', 'The bounce, and how to stop', 'easy'),
            _q('What does the hadith promise a person who finds recitation hard?', ['Two rewards', 'No reward until it is perfect', 'The same rank as the scribes', 'That it will become easy in a year'], 0, 'One who stumbles and finds it hard has two rewards.', 'What tajweed is', 'easy'),
        ],
    },

    'Tajweed: noon and meem': {
        'one_line': 'Four rules for a silent noon and three for a silent meem cover most of what you meet on any page of the Qur\'an.',
        'objectives': ['Spot noon saakinah, tanween and meem saakinah on the page.', 'Choose the right rule from the letter that follows.', 'Hold the ghunnah for two counts.'],
        'hook': 'Open the Qur\'an at any page and you will find these rules in almost every line. Learn seven short rules and a whole page begins to read itself.',
        'beats': [
            ('What to look for', '**Noon saakinah** is a noon with no vowel: نْ. **Tanween** is the double vowel at the end of a noun. It is written differently but it sounds like a noon with no vowel, so it follows the same rules.\n\nWhen you meet either one, look at the very next letter. That letter decides the rule.'),
            ('Four rules for noon and tanween', '**1. Clear (izhar).** Before the six throat letters ء ه ع ح غ خ, say the noon plainly with no humming: أَنۡعَمۡتَ (1:7).\n\n**2. Merge (idgham).** Before the letters of يَرۡمَلُون, when the noon ends one word and the letter begins the next, the noon disappears into it.\n- With ي و م ن keep the humming for two counts: فَمَن يَعۡمَلۡ (99:7).\n- With ل and ر there is no humming: يَكُن لَّهُۥ (112:4).\n\n**3. Turn (iqlab).** Before ب the noon becomes a meem, with humming: مِنۢ بَعۡدِ (2:27). Many copies print a small meem above it to remind you.\n\n**4. Hide (ikhfa).** Before the fifteen letters that remain, hold a hum for two counts while your tongue gets ready for the next letter: يَنقُضُونَ (2:27).\n\nInside a single word such as دُنۡيَا the noon stays clear, even though ي follows.'),
            ('Three rules for meem', 'A meem with no vowel is simpler.\n\n- Before another م, merge them and hum for two counts.\n- Before ب, hum lightly with the lips barely touching: تَرۡمِيهِم بِحِجَارَةٖ (105:4).\n- Before every other letter, say it clearly. Take most care before ف and و, because the lips are already close to them.'),
            ('When noon or meem is doubled', 'A noon or meem with a shaddah is always hummed for two counts, wherever it comes: إِنَّ and ثُمَّ. Surah an-Nas is the best place to practise it, because almost every verse ends with one.'),
        ],
        'text': ('وَلَمۡ يَكُن لَّهُۥ كُفُوًا أَحَدُۢ', 'Nor is there any equal to Him.', '112:4',
                 'Three rules in one short verse. The noon of يَكُن merges into the laam with no humming, the tanween of كُفُوًا is clear before the hamzah, and the last daal bounces when you stop.'),
        'turn': 'Small care adds up. A person who takes one extra moment over a noon for the sake of Allah is learning to take care in other things too.',
        'slip': 'Iqlab changes the noon into a meem, never into another letter, and only before ب. If you hear a rule about noon becoming a "t", it is a mistake.',
        'practice': 'Take verses 66 to 71 of Surah al-Baqarah. Find every silent noon and tanween, name the rule, then recite. Check yourself against a reciter in the Quran reader.',
        'recap': ['The next letter decides the rule.', 'Clear before the throat letters.', 'Merge into ي ر م ل و ن.', 'Turn into meem before ب.', 'Hide before the other fifteen, and hum for two counts.'],
        'check': [
            ('Which rule applies in مِنۢ بَعۡدِ?', 'Iqlab. The noon comes before ب, so it becomes a meem with humming.'),
            ('Why is there no humming in يَكُن لَّهُۥ?', 'Merging into ل or ر is complete. Nothing of the noon is left.'),
            ('Why is the noon of دُنۡيَا not merged?', 'Merging happens only between two words. Inside one word the noon stays clear.'),
        ],
        'key_terms': [('Izhar', 'Saying the noon or meem clearly.'), ('Idgham', 'Merging one letter into the next.'), ('Iqlab', 'Turning a noon into a meem before ب.'), ('Ikhfa', 'Hiding the noon behind the next letter with a hum.'), ('Tanween', 'The double vowel at the end of a noun, sounded as a noon.')],
        'sources': [_TAJWEED, _s("Qur'an 112:4; 99:7; 2:27; 105:4; 1:7", 'quran', 'quran', 'The example words.')],
        'quiz': [
            _q('What decides which rule a silent noon takes?', ['The letter after it', 'The letter before it', 'The length of the verse', 'Where the surah was revealed'], 0, 'Always look at the next letter.', 'What to look for', 'easy'),
            _q('Iqlab happens before which letter?', ['ب', 'ت', 'ن', 'ل'], 0, 'Before ب the noon becomes a meem.', 'Four rules for noon and tanween', 'easy'),
            _q('How is the noon read in أَنۡعَمۡتَ?', ['Clearly, because ع is a throat letter', 'Merged into ع', 'As a meem', 'Hidden with a hum'], 0, 'The six throat letters call for izhar.', 'Four rules for noon and tanween'),
            _q('Which pair merges the noon with no humming?', ['ل and ر', 'ي and و', 'م and ن', 'ب and ف'], 0, 'With laam and raa the merging is complete.', 'Four rules for noon and tanween'),
            _q('In تَرۡمِيهِم بِحِجَارَةٖ, what happens to the meem?', ['It is hummed lightly before ب', 'It is dropped', 'It turns into a noon', 'It bounces'], 0, 'A silent meem before ب is hidden with a hum.', 'Three rules for meem'),
            _q('How long is the hum on a noon with a shaddah?', ['Two counts', 'One count', 'Six counts', 'There is none'], 0, 'A doubled noon or meem is held for two counts.', 'When noon or meem is doubled', 'easy'),
        ],
    },

    'Tajweed: the long vowels': {
        'one_line': 'A long vowel can be two, four, five or six counts. A hamzah or a silent letter after it tells you which.',
        'objectives': ['Recognise the three letters of madd.', 'Find the hamzah or sukoon that lengthens them.', 'Keep the same length all through one recitation.'],
        'hook': 'In Surah al-Fatihah you hold one sound for six counts every time you pray. Do you know which word it is, and why?',
        'beats': [
            ('The natural length', '**Madd** means stretching. Three letters stretch: alif after a fathah, waaw with sukoon after a dammah, and yaa with sukoon after a kasrah.\n\nWith nothing special after them they take two counts, no more and no less. That is the **natural madd**. Cutting it short is a real mistake, because in Arabic a short vowel and a long one can make two different words.'),
            ('When a hamzah follows', '- **In the same word:** hold it for four or five counts. This is the joined madd, and every reciter lengthens it: جَآءَ (110:1).\n- **At the start of the next word:** this is the separated madd, usually four or five counts in the common way of reading Hafs, and some routes read it with two: بِمَآ أُنزِلَ (2:4).\n\nChoose one length with your teacher and keep to it from the beginning of your recitation to the end.'),
            ('When a silent letter follows', '- **A letter that is always silent or doubled:** hold six counts. This is the necessary madd: ٱلضَّآلِّينَ (1:7) and ٱلۡحَآقَّةُ (69:1).\n- **A letter that is silent only because you stopped on it:** two, four or six counts, as at the end of ٱلۡعَٰلَمِينَ when you stop. Keep the same choice at each stop.\n\nSome surahs open with separate letters, such as الٓمٓ. The names of letters like laam and meem hold a long vowel and then a silent letter, so they too take six counts.'),
            ('The sign on the page', 'Look for the wavy line ( ٓ ) above a letter. It tells you to hold longer than two counts. Then look at what comes next, a hamzah or a silent letter, and you know the rule.'),
        ],
        'text': ('صِرَٰطَ ٱلَّذِينَ أَنۡعَمۡتَ عَلَيۡهِمۡ غَيۡرِ ٱلۡمَغۡضُوبِ عَلَيۡهِمۡ وَلَا ٱلضَّآلِّينَ',
                 'The path of those You have blessed, not of those who earned anger, nor of those who went astray.', '1:7',
                 'The alif in the last word is followed by a doubled laam. That is the necessary madd, six counts.'),
        'hadith': ('Anas was asked how the Prophet ﷺ recited. He said: It was with lengthening. Then he recited Bismillahi r-Rahmani r-Rahim, lengthening "Bismillah", lengthening "ar-Rahman" and lengthening "ar-Rahim".', 'Sahih al-Bukhari 5046', 'H, sahih'),
        'turn': 'Lengthening slows you down, and slowing down gives your heart time to follow your tongue. Notice what you feel in al-Fatihah when you stop rushing its last word.',
        'slip': 'Longer is not always better. Stretching a natural madd to four counts to sound beautiful is as much a mistake as cutting it short.',
        'practice': 'Count with your fingers. Open one finger for each count on ٱلضَّآلِّينَ in every prayer today, until six feels natural.',
        'recap': ['Three letters stretch: ا و ي.', 'Two counts is the natural length.', 'A hamzah in the same word gives four or five.', 'A fixed silent or doubled letter gives six.', 'Choose one length and keep to it.'],
        'check': [
            ('How many counts is the long vowel in ٱلضَّآلِّينَ, and why?', 'Six, because a doubled laam follows it in the same word.'),
            ('What is the difference between جَآءَ and بِمَآ أُنزِلَ?', 'In the first the hamzah is in the same word. In the second it begins the next word.'),
            ('What does the wavy line tell you?', 'To hold the vowel for longer than two counts.'),
        ],
        'key_terms': [('Madd', 'Lengthening a long vowel.'), ('Natural madd', 'The normal length of two counts.'), ('Joined madd', 'A long vowel followed by a hamzah in the same word.'), ('Necessary madd', 'A long vowel followed by a fixed silent or doubled letter, held for six counts.'), ('Count (harakah)', 'The unit used to measure length, about the time it takes to open or close a finger.')],
        'sources': [_TAJWEED, _s('Sahih al-Bukhari 5046', 'hadith', 'sahih', 'How the Prophet ﷺ lengthened his recitation.'), _s("Qur'an 1:7; 2:4; 69:1; 110:1", 'quran', 'quran', 'The example words.')],
        'quiz': [
            _q('How long is a natural madd?', ['Two counts', 'One count', 'Four counts', 'Six counts'], 0, 'With no hamzah or sukoon after it, it takes two.', 'The natural length', 'easy'),
            _q('Why is جَآءَ held longer than two counts?', ['A hamzah follows in the same word', 'It is the first word of the surah', 'The jeem is heavy', 'It ends the verse'], 0, 'That is the joined madd.', 'When a hamzah follows'),
            _q('How many counts does ٱلۡحَآقَّةُ take?', ['Six', 'Two', 'Three', 'One'], 0, 'A doubled qaaf follows the long vowel, so the madd is necessary.', 'When a silent letter follows'),
            _q('You stop on ٱلۡعَٰلَمِينَ. Which lengths are allowed for the yaa?', ['Two, four or six', 'Only six', 'Only one', 'Three or five'], 0, 'The silence is only from stopping, so all three are allowed.', 'When a silent letter follows', 'hard'),
            _q('What should you do after choosing a length for the separated madd?', ['Keep to it through the recitation', 'Change it for variety', 'Use it only in prayer', 'Double it at the end'], 0, 'Consistency is part of correct recitation.', 'When a hamzah follows'),
            _q('What does a wavy line above a letter tell you?', ['Hold it longer than two counts', 'Stop reading', 'Say it heavily', 'Skip the letter'], 0, 'It marks a madd that is longer than the natural one.', 'The sign on the page', 'easy'),
        ],
    },

    'The conditions of the shahadah': {
        'one_line': 'The testimony of faith is easy to say. Scholars gathered from the Qur\'an what has to be in the heart and the life for it to be true.',
        'objectives': ['Say what each half of the shahadah affirms.', 'List the conditions scholars drew from the Qur\'an, each with its verse.', 'Use them to look at yourself, never to judge someone else.'],
        'hook': 'Wahb ibn Munabbih, an early scholar, was asked: is not "la ilaha illallah" the key to Paradise? He said yes, but every key has teeth, and a key without teeth will not open the door.',
        'beats': [
            ('Two halves of one sentence', 'The first half, **la ilaha illallah**, denies and then affirms. It denies that anything deserves worship, then affirms that Allah alone does. The second half says that Muhammad ﷺ is the Messenger of Allah, so we worship Allah in the way he taught.'),
            ('Where the list comes from', 'You will not find a verse that says "the conditions are seven" or "eight". Scholars read all the verses and hadith about this testimony and collected what they ask for. Some count seven and some add an eighth. The number is a teaching tool. What it points to is in the Qur\'an.'),
            ('The conditions, with their verses', '- **Knowledge:** to know what it means. "So know that there is no god but Allah" (47:19).\n- **Certainty:** to hold it without doubt (49:15).\n- **Acceptance:** not to turn away out of pride, as some did when they heard it (37:35).\n- **Submission:** to give yourself to Allah and do good (31:22).\n- **Truthfulness:** for the heart to agree with the tongue (2:8).\n- **Sincerity:** to worship Him alone and not for show (98:5).\n- **Love:** to love Allah above all else (2:165).\n- **Rejecting false gods:** to leave whatever is worshipped besides Him (2:256). This is the one that some lists add as the eighth.'),
            ('What the list is for', 'A person becomes a Muslim by saying the testimony and meaning it. Nobody sits an exam on eight points first. The list is for the rest of life. It shows which part of your faith is strong today and which part needs care.\n\nAnas reported that the Prophet ﷺ told Mu\'adh that whoever bears this witness truthfully from the heart, Allah keeps from the Fire (Sahih al-Bukhari 128). The words "truthfully from the heart" are the point of the whole list.'),
        ],
        'text': ('فَٱعۡلَمۡ أَنَّهُۥ لَآ إِلَٰهَ إِلَّا ٱللَّهُ وَٱسۡتَغۡفِرۡ لِذَنۢبِكَ وَلِلۡمُؤۡمِنِينَ وَٱلۡمُؤۡمِنَٰتِۗ وَٱللَّهُ يَعۡلَمُ مُتَقَلَّبَكُمۡ وَمَثۡوَىٰكُمۡ',
                 'So know that there is no god but Allah, and ask forgiveness for your sin and for the believing men and women. Allah knows your movements and your resting place.', '47:19',
                 'Knowledge comes before speech and action. Al-Bukhari named a chapter of his Book of Knowledge after this verse.'),
        'hadith': ('Whoever dies knowing that there is no god but Allah enters Paradise.', 'Sahih Muslim 26', 'H, sahih'),
        'turn': 'Take the eight words one at a time and ask an honest question about each. Do I know what I am saying? Do I love the One I am saying it to? Begin with the one that made you pause.',
        'slip': 'This list is not for testing other people. Whoever says the shahadah is treated as a Muslim, and what is in the heart is left to Allah.',
        'practice': 'After one prayer each day, say la ilaha illallah slowly and think about a single condition. In eight days you will have been through them all.',
        'recap': ['The first half denies and then affirms.', 'The list was gathered by scholars from the texts.', 'Some count seven, some eight.', 'Saying it and meaning it makes a person Muslim.', 'The list is for looking at yourself.'],
        'check': [
            ('Why do some scholars say seven and others eight?', 'The list was drawn from many texts. Some add rejecting false gods as its own point.'),
            ('Which condition does 2:8 warn about?', 'Truthfulness. It describes people who say they believe and do not.'),
            ('May you use the list to decide that someone is not a Muslim?', 'No. We accept what people say, and leave their hearts to Allah.'),
        ],
        'key_terms': [('Shahadah', 'The testimony that there is no god but Allah and Muhammad is His Messenger.'), ('Ikhlas', 'Sincerity: doing something for Allah alone.'), ('Yaqin', 'Certainty.'), ('Taghut', 'Anything worshipped or obeyed in place of Allah.')],
        'sources': [_s("Qur'an 47:19; 49:15; 37:35; 31:22; 2:8; 98:5; 2:165; 2:256", 'quran', 'quran', 'One verse for each condition.'),
                    _s('Sahih Muslim 26; Sahih al-Bukhari 128', 'hadith', 'sahih', 'Knowledge, and truthfulness from the heart.'),
                    _s('Sahih al-Bukhari, Book of Funerals, chapter heading', note='Where the words of Wahb ibn Munabbih about the key are quoted.'),
                    _s('The Testimony of Faith: a Summary of La ilaha illallah', note='A short booklet that lists eight conditions.'),
                    _s('Bilal Philips, The Fundamentals of Tawheed', note='On the three categories of tawhid.')],
        'quiz': [
            _q('What does the first half of the shahadah do?', ['Denies all false worship, then affirms Allah alone', 'Lists the names of Allah', 'Names the prophets', 'Describes the prayer'], 0, 'It is a denial followed by an affirmation.', 'Two halves of one sentence', 'easy'),
            _q('Where does the list of conditions come from?', ['Scholars gathered it from the Qur\'an and hadith', 'A single verse that numbers them', 'The four caliphs', 'A later council'], 0, 'No single text numbers them.', 'Where the list comes from'),
            _q('Which verse begins "So know that there is no god but Allah"?', ['47:19', '2:8', '98:5', '31:22'], 0, 'It is the verse for the condition of knowledge.', 'The conditions, with their verses'),
            _q('Saying it only so that people will see you breaks which condition?', ['Sincerity', 'Knowledge', 'Certainty', 'Acceptance'], 0, 'Sincerity means worshipping Allah alone and not for show.', 'The conditions, with their verses'),
            _q('What is the best use of the list?', ['To look at your own faith', 'To test new Muslims', 'To rank scholars', 'To replace the five pillars'], 0, 'It is a mirror for yourself.', 'What the list is for', 'easy'),
            _q('How does a person become a Muslim?', ['By saying the testimony and meaning it', 'By passing an exam on the conditions', 'By learning Arabic first', 'By getting a certificate'], 0, 'The list of conditions is for the rest of life, not an entry exam.', 'What the list is for', 'easy'),
        ],
    },

    "The Prophet's ancestors": {
        'one_line': 'From Ibrahim to Abdullah: the family the Prophet ﷺ was born into, and which parts of the line historians agree on.',
        'objectives': ['Name the Prophet\'s ﷺ line back to Qusayy.', 'Explain why scholars stop at Adnan.', 'Describe what Qusayy and Hashim did for Makkah.'],
        'hook': 'Arabs of that time could recite their grandfathers the way we recite phone numbers. The Prophet\'s ﷺ line was known for twenty-one generations. Beyond that, honest scholars stopped.',
        'beats': [
            ('The line scholars agree on', 'Al-Bukhari gives the line at the head of his chapter on the coming of the Prophet ﷺ: Muhammad, son of Abdullah, son of Abd al-Muttalib, son of Hashim, son of Abd Manaf, son of Qusayy, son of Kilab, son of Murrah, son of Ka\'b, son of Lu\'ayy, son of Ghalib, son of Fihr, son of Malik, son of an-Nadr, son of Kinanah, son of Khuzaymah, son of Mudrikah, son of Ilyas, son of Mudar, son of Nizar, son of Ma\'add, son of Adnan.'),
            ('Why it stops at Adnan', 'Adnan was a descendant of Isma\'il, the son of Ibrahim. That much is agreed. The names between Adnan and Isma\'il are not. The reports differ in names and in number, so careful historians leave the gap open. This is a good habit to learn: say what is known, and say where knowledge ends.'),
            ('Qusayy gathers Quraysh', 'Around two centuries before the Prophet ﷺ the tribe of Khuza\'ah looked after the Kaaba. Qusayy, who had married the daughter of their chief, took over its care. He brought the scattered clans of Quraysh to live around it and built **Dar an-Nadwah**, the meeting house where they decided on war, trade and marriage. Giving pilgrims food and water became an honour handed down in the family.'),
            ('Hashim and the caravans', 'Hashim, the son of Abd Manaf, was first named Amr. Reports say that in a year of famine he crumbled bread into broth and fed the people of Makkah, and that his name comes from that crumbling. He is also linked to the two yearly trade journeys, in winter and in summer, which Surah Quraysh mentions as a favour of Allah (106:1-4).\n\nHis son was Abd al-Muttalib, the grandfather who cared for the Prophet ﷺ when he was orphaned, and whose son Abdullah was the Prophet\'s ﷺ father.'),
        ],
        'text': ('رَّبَّنَآ إِنِّيٓ أَسۡكَنتُ مِن ذُرِّيَّتِي بِوَادٍ غَيۡرِ ذِي زَرۡعٍ عِندَ بَيۡتِكَ ٱلۡمُحَرَّمِ رَبَّنَا لِيُقِيمُواْ ٱلصَّلَوٰةَ فَٱجۡعَلۡ أَفۡـِٔدَةٗ مِّنَ ٱلنَّاسِ تَهۡوِيٓ إِلَيۡهِمۡ وَٱرۡزُقۡهُم مِّنَ ٱلثَّمَرَٰتِ لَعَلَّهُمۡ يَشۡكُرُونَ',
                 'Our Lord, I have settled some of my offspring in a valley with no crops, by Your Sacred House, our Lord, so that they may establish prayer. So make the hearts of people incline to them, and provide them with fruits, so that they may be thankful.', '14:37',
                 'This is the prayer of Ibrahim. The family story of Makkah begins here.'),
        'hadith': ('Allah chose Kinanah from the children of Isma\'il, and chose Quraysh from Kinanah, and chose Banu Hashim from Quraysh, and chose me from Banu Hashim.', 'Sahih Muslim 2276', 'H, sahih'),
        'turn': 'A noble family did not make the work easy for the Prophet ﷺ, and some of his own relatives fought him. The Qur\'an says the most honoured with Allah is the most mindful of Him (49:13). Be grateful for good parents, then build something of your own.',
        'slip': 'Charts online often run the line all the way to Adam with every name filled in. The names above Adnan are not established. Treat those charts as tradition and not as fact.',
        'practice': 'Learn the line as far as Hashim: Muhammad, Abdullah, Abd al-Muttalib, Hashim. Then ask an older relative for your own line, and write down where it stops being certain.',
        'recap': ['The line is agreed as far as Adnan.', 'Adnan descends from Isma\'il, but the names between are not certain.', 'Qusayy gathered Quraysh around the Kaaba.', 'Hashim fed Makkah in a famine.', 'Honour with Allah is by taqwa.'],
        'check': [
            ('Who built Dar an-Nadwah, and what was it for?', 'Qusayy. It was the meeting house where Quraysh settled their affairs.'),
            ('Why do careful historians stop at Adnan?', 'The reports about the names above him do not agree.'),
            ('Which surah mentions the winter and summer journeys?', 'Surah Quraysh, 106.'),
        ],
        'key_terms': [('Adnan', 'The ancestor at whom the agreed line of the Prophet ﷺ stops.'), ('Quraysh', 'The tribe of Makkah to which the Prophet ﷺ belonged.'), ('Dar an-Nadwah', 'The meeting house of Quraysh, built by Qusayy.'), ('Banu Hashim', 'The clan of the Prophet ﷺ, named after his great-grandfather.')],
        'sources': [_s("Qur'an 14:37; 106:1-4; 49:13", 'quran', 'quran', 'Ibrahim\'s prayer, the two journeys, and true honour.'),
                    _s('Sahih Muslim 2276', 'hadith', 'sahih', 'The choosing of Banu Hashim.'),
                    _s('Sahih al-Bukhari, Merits of the Ansar, chapter on the coming of the Prophet ﷺ', note='The line as far as Adnan.'),
                    _s('Ebrahim Noor, Sirah of Muhammad, vol. 1: The Noble Lineage (Coventry, 2023)', note='The offices of Quraysh, Qusayy and Hashim. These details come from historians and not from the Qur\'an.')],
        'quiz': [
            _q('At which ancestor does the agreed line stop?', ['Adnan', 'Hashim', 'Isma\'il', 'Kinanah'], 0, 'The names above Adnan are disputed.', 'Why it stops at Adnan', 'easy'),
            _q('What is Qusayy known for?', ['Gathering Quraysh around the Kaaba', 'Building the Kaaba', 'Leading the conquest of Makkah', 'Digging Zamzam for the first time'], 0, 'He settled the clans there and built their meeting house.', 'Qusayy gathers Quraysh'),
            _q('What do reports say Hashim did in a year of famine?', ['Fed the people of Makkah with bread and broth', 'Moved the tribe to Syria', 'Closed the Kaaba', 'Raised the price of grain'], 0, 'His name is linked to crumbling bread.', 'Hashim and the caravans'),
            _q('Who was the Prophet\'s ﷺ great-grandfather?', ['Hashim', 'Qusayy', 'Abdullah', 'Abd al-Muttalib'], 0, 'Muhammad, Abdullah, Abd al-Muttalib, Hashim.', 'The line scholars agree on'),
            _q('What makes a person most honoured with Allah, according to 49:13?', ['Taqwa', 'Lineage', 'Wealth', 'Tribe'], 0, 'The verse names mindfulness of Allah.', 'What this asks of you', 'easy'),
            _q('Which house did Quraysh use to settle their affairs?', ['Dar an-Nadwah', 'Dar al-Arqam', 'Dar al-Hikmah', 'Dar al-Hijrah'], 0, 'Qusayy built it as their meeting house.', 'Qusayy gathers Quraysh'),
        ],
    },

    'Scholars and manuscripts of our region': {
        'one_line': 'For eight centuries people in what is now Nigeria and its neighbours wrote in Arabic. Much of it still waits in family libraries to be read.',
        'objectives': ['Name writers from Kanem, Timbuktu and Hausaland.', 'Say what the Arabic Literature of Africa project did.', 'Explain why old papers at home may matter.'],
        'hook': 'In 1964 a young historian at the University of Ibadan began photographing old Arabic manuscripts from northern Nigeria. He thought one book could list them all. Forty years later the list filled volumes and was still growing.',
        'beats': [
            ('Before there was a Nigeria', 'The earliest West African writer we know by name is **Ibrahim ibn Ya\'qub al-Kanemi**, a poet from Kanem, near Lake Chad, who died around 1212. Lines of his poems survive because writers in Morocco and Muslim Spain copied them.\n\nBy the sixteenth century there were many more writers, in Borno, in Hausaland and in Timbuktu. Arabic did here what Latin did in Europe. It was the shared language of study across peoples who spoke many others.'),
            ('A family of writers', 'The best-known family of scholars in our region is that of **Usman dan Fodio** (died 1817), who wrote at least a hundred works. His brother Abdullah and his son Muhammad Bello wrote on law, language, government and history. His daughter **Nana Asma\'u** wrote poems in Arabic, Fulfulde and Hausa, and trained women teachers who took learning to women in the villages.\n\nThey were not alone. The record has whole chapters for Kano, Katsina, Zaria, Bauchi and Borno, and for the scholars of Ilorin, Ibadan and Lagos.'),
            ('Writing our own languages', 'The Arabic script was also used for Hausa, Fulfulde, Kanuri, Yoruba and others. This writing is called **ajami**. People wrote poems, letters, medicine and accounts in it, long before these languages were commonly written in Latin letters.'),
            ('Finding them again', 'The historian was **John Hunwick**. His project at Ibadan grew into the series *Arabic Literature of Africa*. Its second volume, on what is now Nigeria and its neighbours, came out in 1995 with the help of Nigerian scholars.\n\nIn 2005 he described large collections in Timbuktu, a collection of about three thousand manuscripts that had belonged to a scholar of Kano and is now in an American library, and private libraries still uncatalogued. He also named Arewa House in Kaduna, the research centre of Ahmadu Bello University, among the places working on them.'),
        ],
        'text': ('يَـٰٓأَيُّهَا ٱلَّذِينَ ءَامَنُوٓاْ إِذَا قِيلَ لَكُمۡ تَفَسَّحُواْ فِي ٱلۡمَجَٰلِسِ فَٱفۡسَحُواْ يَفۡسَحِ ٱللَّهُ لَكُمۡۖ وَإِذَا قِيلَ ٱنشُزُواْ فَٱنشُزُواْ يَرۡفَعِ ٱللَّهُ ٱلَّذِينَ ءَامَنُواْ مِنكُمۡ وَٱلَّذِينَ أُوتُواْ ٱلۡعِلۡمَ دَرَجَٰتٖۚ وَٱللَّهُ بِمَا تَعۡمَلُونَ خَبِيرٞ',
                 'You who believe, when you are told to make room in gatherings, make room, and Allah will make room for you. And when you are told to rise, rise. Allah raises those of you who believe and those given knowledge by degrees. Allah is aware of what you do.', '58:11',
                 'The verse is about a gathering of learning. Making room for others comes before the promise of being raised.'),
        'hadith': ('Whoever follows a path in search of knowledge, Allah makes easy for him a path to Paradise.', 'Sahih Muslim 2699', 'H, sahih'),
        'turn': 'You study engineering in a region where people wrote books about the stars, medicine and law by lamplight. Their tradition of learning is yours too. What will you write down that someone could use two hundred years from now?',
        'slip': 'It is often said that Africa south of the Sahara had only spoken history until Europeans came. Tens of thousands of manuscripts say otherwise.',
        'practice': 'Ask the older people in your family whether there are old handwritten Arabic or ajami papers at home. Keep them dry and out of the sun, do not use tape or glue on them, and tell a university library or Arewa House before moving them.',
        'recap': ['Al-Kanemi, who died around 1212, is the earliest West African writer we know by name.', 'The family of Usman dan Fodio wrote on many subjects.', 'Nana Asma\'u wrote in three languages and trained teachers.', 'Ajami is African languages in Arabic script.', 'Many manuscripts are still not catalogued.'],
        'check': [
            ('How do we know the poems of al-Kanemi?', 'Writers in Morocco and Muslim Spain quoted parts of them.'),
            ('What is ajami?', 'An African language written in the Arabic script.'),
            ('What should you do with old papers at home?', 'Keep them dry, do not repair them yourself, and ask a library for advice.'),
        ],
        'key_terms': [('Ajami', 'African languages written in the Arabic script.'), ('Manuscript', 'A book or paper written by hand.'), ('Arewa House', 'A research centre of Ahmadu Bello University in Kaduna that keeps historical papers.'), ('Nana Asma\'u', 'Scholar, poet and teacher, daughter of Usman dan Fodio.')],
        'sources': [_s('John Hunwick, Arabic Literature of Africa: Project and Publication (Northwestern University, 2005)', note='Al-Kanemi, the project, and the state of the collections in 2005. The numbers will have changed since.'),
                    _s('John Hunwick and others, Arabic Literature of Africa, vol. 2: The Writings of Central Sudanic Africa (Brill, 1995)', note='The main reference for writers of our region.'),
                    _s("Qur'an 58:11", 'quran', 'quran', 'Those given knowledge are raised by degrees.'),
                    _s('Sahih Muslim 2699', 'hadith', 'sahih', 'The path of knowledge.')],
        'quiz': [
            _q('Who is the earliest West African writer we know by name?', ['Ibrahim al-Kanemi', 'Usman dan Fodio', 'Muhammad Bello', 'Nana Asma\'u'], 0, 'He died around 1212.', 'Before there was a Nigeria', 'easy'),
            _q('Which languages did Nana Asma\'u write in?', ['Arabic, Fulfulde and Hausa', 'Arabic only', 'English and Hausa', 'Yoruba and Kanuri'], 0, 'She used all three to reach more people.', 'A family of writers'),
            _q('What is ajami?', ['African languages in Arabic script', 'A style of calligraphy from Persia', 'A book of law', 'A kind of paper'], 0, 'Hausa, Fulfulde, Kanuri and Yoruba have all been written this way.', 'Writing our own languages', 'easy'),
            _q('Where did Hunwick begin his work on these manuscripts?', ['The University of Ibadan', 'Cairo', 'Timbuktu', 'London'], 0, 'He began there in 1964.', 'Finding them again'),
            _q('What is the best first step with old papers found at home?', ['Keep them dry and ask a library', 'Tape the torn pages', 'Wash them', 'Sell them online'], 0, 'Home repairs often do lasting damage.', 'Practise this week'),
            _q('About when did the second volume of the record, on our region, come out?', ['1995', '1804', '1964', '2020'], 0, 'It was prepared with the help of Nigerian scholars.', 'Finding them again', 'hard'),
        ],
    },
}
