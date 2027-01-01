"""The Arabic letters: names, where each one is made and how it sounds.

Points of articulation and qualities follow the seventeen-place list of
Ibn al-Jazari, the one used for the reading of Hafs from Asim.
"""

# zone: (title, arabic, what happens there)
ZONES = {
    'open': ('Open space of the mouth and throat', 'الجَوْف', 'Nothing touches. The air simply flows.'),
    'throat-deep': ('Deepest part of the throat', 'أَقْصَى الحَلْق', 'Right down by the vocal cords.'),
    'throat-mid': ('Middle of the throat', 'وَسَط الحَلْق', 'The throat walls come close together.'),
    'throat-near': ('Top of the throat', 'أَدْنَى الحَلْق', 'Just behind the mouth.'),
    'tongue-back': ('Very back of the tongue', 'أَقْصَى اللِّسَان', 'It presses the soft part of the roof.'),
    'tongue-back-2': ('Back of the tongue, a little forward', 'أَقْصَى اللِّسَان', 'It presses where the roof turns hard.'),
    'tongue-mid': ('Middle of the tongue', 'وَسَط اللِّسَان', 'It rises to the middle of the roof.'),
    'side-back': ('Side of the tongue', 'حَافَّة اللِّسَان', 'One side, or both, presses the upper back teeth.'),
    'side-front': ('Front sides of the tongue', 'حَافَّة اللِّسَان', 'The edge and tip meet the gum above the front teeth.'),
    'tip-gum': ('Tip of the tongue on the gum', 'طَرَف اللِّسَان', 'The tip touches the gum above the two front teeth.'),
    'tip-gum-top': ('Top of the tip, near the gum', 'طَرَف اللِّسَان', 'The tip taps the gum once, with its upper side.'),
    'tip-root': ('Tip of the tongue at the teeth roots', 'طَرَف اللِّسَان', 'The top of the tip presses where the front teeth grow.'),
    'tip-close': ('Tip of the tongue just behind the teeth', 'طَرَف اللِّسَان', 'A narrow gap is left and the air whistles through.'),
    'tip-edge': ('Tip of the tongue at the teeth edges', 'طَرَف اللِّسَان', 'The tip shows slightly between the teeth.'),
    'lip-teeth': ('Lower lip and upper teeth', 'بَطْن الشَّفَة السُّفْلَى', 'The edges of the top front teeth touch inside the lower lip.'),
    'lips': ('Both lips', 'الشَّفَتَان', 'The lips close, or round without closing.'),
    'nose': ('The nose', 'الخَيْشُوم', 'The hum of noon and meem comes from here.'),
}

# letter: name, arabic name, latin, zone, how to say it, letters it is mixed up with
LETTERS = {
    'ا': ('Alif', 'أَلِف', 'aa', 'open', 'Alif has no sound of its own. It stretches the “a” before it, or it is a seat for hamzah.', 'لء'),
    'ب': ('Baa', 'بَاء', 'b', 'lips', 'Like “b” in “book”. Close both lips and let go.', 'تثنم'),
    'ت': ('Taa', 'تَاء', 't', 'tip-root', 'A light “t”, with the tongue on the roots of the front teeth and a little breath after it.', 'بثطد'),
    'ث': ('Thaa', 'ثَاء', 'th', 'tip-edge', 'Like “th” in “think”. Let the tip of the tongue show between the teeth.', 'تسذب'),
    'ج': ('Jeem', 'جِيم', 'j', 'tongue-mid', 'Like “j” in “jam”. The sound stops completely before it is let go.', 'حخش'),
    'ح': ('Ḥaa', 'حَاء', 'ḥ', 'throat-mid', 'A strong, clean breath from the middle of the throat, as when you breathe on glass to wipe it. No voice.', 'هخج'),
    'خ': ('Khaa', 'خَاء', 'kh', 'throat-near', 'A rough breath from the top of the throat, like the end of Scottish “loch”. Always heavy.', 'حغج'),
    'د': ('Daal', 'دَال', 'd', 'tip-root', 'A light “d”, with the tongue on the roots of the front teeth.', 'ذضت'),
    'ذ': ('Dhaal', 'ذَال', 'dh', 'tip-edge', 'Like “th” in “this”. The tongue shows between the teeth and the voice is on.', 'دزظث'),
    'ر': ('Raa', 'رَاء', 'r', 'tip-gum-top', 'One light tap of the tongue. Do not roll it over and over.', 'زلد'),
    'ز': ('Zaay', 'زَاي', 'z', 'tip-close', 'Like “z” in “zero”, with a buzz.', 'رذس'),
    'س': ('Seen', 'سِين', 's', 'tip-close', 'Like “s” in “seen”. Thin and whistling.', 'شصث'),
    'ش': ('Sheen', 'شِين', 'sh', 'tongue-mid', 'Like “sh” in “ship”. The breath spreads through the mouth.', 'سجص'),
    'ص': ('Ṣaad', 'صَاد', 'ṣ', 'tip-close', 'A heavy “s”. The back of the tongue rises and the sound fills the mouth.', 'سضش'),
    'ض': ('Ḍaad', 'ضَاد', 'ḍ', 'side-back', 'A heavy sound from the side of the tongue against the upper back teeth. It is not a heavy “d” and not “z”.', 'دظص'),
    'ط': ('Ṭaa', 'طَاء', 'ṭ', 'tip-root', 'A heavy, strong “t” with no breath after it.', 'تظض'),
    'ظ': ('Ẓaa', 'ظَاء', 'ẓ', 'tip-edge', 'A heavy “th” as in “this”. The tip shows between the teeth and the back of the tongue is high.', 'ذضط'),
    'ع': ('ʿAyn', 'عَيْن', 'ʿ', 'throat-mid', 'A voiced squeeze in the middle of the throat. English has no letter like it.', 'ءغح'),
    'غ': ('Ghayn', 'غَيْن', 'gh', 'throat-near', 'Like a soft gargle, with the voice on. Always heavy.', 'خعق'),
    'ف': ('Faa', 'فَاء', 'f', 'lip-teeth', 'Like “f” in “far”. The top teeth touch the inside of the lower lip.', 'قبث'),
    'ق': ('Qaaf', 'قَاف', 'q', 'tongue-back', 'A deep, heavy stop from the very back of the tongue. Deeper than “k”.', 'كغف'),
    'ك': ('Kaaf', 'كَاف', 'k', 'tongue-back-2', 'Like “k” in “keep”, light, with a little breath after it.', 'قتل'),
    'ل': ('Laam', 'لَام', 'l', 'side-front', 'A light “l”, as in “leaf”, not as in “full”.', 'نركا'),
    'م': ('Meem', 'مِيم', 'm', 'lips', 'Like “m” in “moon”. The lips close and the hum passes through the nose.', 'نبف'),
    'ن': ('Noon', 'نُون', 'n', 'tip-gum', 'Like “n” in “noon”. The tip touches the gum and the hum passes through the nose.', 'مبتل'),
    'ه': ('Haa', 'هَاء', 'h', 'throat-deep', 'Like “h” in “hello”, from deep in the throat. Light and airy.', 'حءع'),
    'و': ('Waaw', 'وَاو', 'w', 'lips', 'Like “w” in “wet”. The lips round without closing.', 'فرب'),
    'ي': ('Yaa', 'يَاء', 'y', 'tongue-mid', 'Like “y” in “yes”.', 'نبت'),
    'ء': ('Hamzah', 'هَمْزَة', 'ʾ', 'throat-deep', 'The small catch in the throat in “uh-oh”. It may stand alone or sit on alif, waaw or yaa.', 'عهي'),
}
ORDER = list(LETTERS)
NOT_JOINING = 'ادذرزوء'

WHISPERED = 'فحثهشخصسكت'
STRONG = 'ءجدقطبكت'
MIDDLE = 'لنعمر'
HEAVY = 'خصضغطقظ'
CLOSED = 'صضطظ'
QALQALAH = 'قطبجد'
WHISTLING = 'صسز'
SUN = 'تثدذرزسشصضطظلن'
MOON = 'ابغحجكوخفعقيمه'
THROAT = 'ءهعحغخ'

VOWELS = {'a': ('َ', 'Fatḥah'), 'i': ('ِ', 'Kasrah'), 'u': ('ُ', 'Ḍammah')}


# How to recognise each one on the page.
SHAPES = {
    'ا': 'One straight stroke from top to bottom.',
    'ب': 'A shallow boat with one dot below.',
    'ت': 'The same boat with two dots above.',
    'ث': 'The same boat with three dots above.',
    'ج': 'A hook and a deep bowl, with one dot inside the bowl.',
    'ح': 'The hook and bowl with no dot.',
    'خ': 'The hook and bowl with one dot above.',
    'د': 'A small corner that sits on the line.',
    'ذ': 'The same corner with one dot above.',
    'ر': 'A short curve that slides below the line.',
    'ز': 'The same curve with one dot above.',
    'س': 'Three small teeth and a round tail.',
    'ش': 'Three teeth and a tail, with three dots above.',
    'ص': 'A long loop, one small tooth and a round tail.',
    'ض': 'The same loop and tail with one dot above.',
    'ط': 'A long loop with a tall stick standing on it.',
    'ظ': 'The loop and stick with one dot above.',
    'ع': 'A small open mouth over a deep bowl.',
    'غ': 'The same mouth and bowl with one dot above.',
    'ف': 'A small round head on a long flat boat, with one dot above.',
    'ق': 'A small round head on a deep bowl, with two dots above.',
    'ك': 'A tall back and a flat base, with a small mark inside.',
    'ل': 'A tall stroke that curves into a hook below.',
    'م': 'A small knot with a tail that drops straight down.',
    'ن': 'A deep bowl with one dot above.',
    'ه': 'A small loop on its own. In the middle of a word it becomes two loops.',
    'و': 'A small round head with a tail that curls below the line.',
    'ي': 'A double curve like a swan, with two dots below.',
    'ء': 'A tiny hook that stands alone, or sits on alif, waaw or a yaa without dots.',
}


def name(c):
    return LETTERS[c][0]


def forms(c):
    """(alone, start, middle, end) of a letter."""
    z = '\u200d'
    if c == 'ء':
        return ['ء', 'أ', 'ئـ', 'ـأ']
    if c in NOT_JOINING:
        return [c, c, z + c, z + c]
    return [c, c + z, z + c + z, z + c]
