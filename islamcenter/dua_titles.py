"""English titles for the 134 Hisn al-Muslim chapters.

The imported Hisn al-Muslim dataset stores chapter headings in Arabic only.
This mapping gives every chapter a clear English title for the API, the SPA
and future imports, while keeping the Arabic heading available for lookup.
"""

from __future__ import annotations

import re

DUA_TITLES_EN: dict[str, str] = {
    'المقدمة': 'Introduction',
    'فضل الذكر': 'The virtue of dhikr (remembrance of Allah)',
    'أذكار الاستيقاظ من النوم': 'Duas when waking up from sleep',
    'دعاء لبس الثوب': 'Dua when wearing a garment',
    'دعاء لبس الثوب الجديد': 'Dua when wearing a new garment',
    'الدعاء لمن لبس ثوباً جديداً': 'Dua for the one wearing a new garment',
    'ما يقول إذا وضع الثوب': 'What to say when undressing',
    'دعاء دخول الخلاء': 'Dua when entering the toilet',
    'دعاء الخروج من الخلاء': 'Dua when leaving the toilet',
    'الذكر قبل الوضوء': 'Remembrance before wudu (ablution)',
    'الذكر بعد الفراغ من الوضوء': 'Remembrance after completing wudu',
    'الذكر عند الخروج من المنزل': 'Dua when leaving the home',
    'الذكر عند الدخول المنزل': 'Dua when entering the home',
    'دعاء الذهاب إلى المسجد': 'Dua when going to the mosque',
    'دعاء دخول المسجد': 'Dua when entering the mosque',
    'دعاء الخروج من المسجد': 'Dua when leaving the mosque',
    'أذكار الأذان': 'What to say during the adhan (call to prayer)',
    'دعاء الاستفتاح': 'Dua for opening the prayer (al-istiftah)',
    'دعاء الركوع': 'Dua in ruku (bowing)',
    'دعاء الرفع من الركوع': 'Dua when rising from ruku',
    'دعاء السجود': 'Dua in sujud (prostration)',
    'دعاء الجلسة بين السجدتين': 'Dua between the two prostrations',
    'دعاء سجود التلاوة': 'Dua of the prostration of recitation (sujud al-tilawah)',
    'التشهد': 'The tashahhud',
    'الصلاة على النبي صلى الله عليه وسلم بعد التشهد': 'Salawat on the Prophet ﷺ after the tashahhud',
    'الدعاء بعد التشهد الأخير وقبل السلام': 'Dua after the final tashahhud and before the taslim',
    'الأذكار بعد السلام من الصلاة': 'Remembrance after the prayer',
    'دعاء صلاة الاستخارة': 'Dua of istikhara (prayer for guidance)',
    'أذكار الصباح والمساء': 'Morning and evening remembrance',
    'أذكار النوم': 'Remembrance before sleep',
    'الدعاء إذا تقلب ليلاً': 'Dua when turning over during the night',
    'دعاء القلق والفزع في النوم ومن بلي بالوحشة': 'Dua for anxiety and night fright, and for loneliness',
    'ما يفعل من رأى الرؤيا أو الحلم': 'What to do when seeing a dream or a bad dream',
    'دعاء قنوت الوتر': 'Dua of qunut in witr',
    'الذكر عقب السلام من الوتر': 'Remembrance after the taslim of witr',
    'دعاء الهم والحزن': 'Dua for anxiety and sorrow',
    'دعاء الكرب': 'Dua for distress',
    'دعاء لقاء العدو وذي السلطان': 'Dua when meeting an enemy or a ruler',
    'دعاء من خاف ظلم السلطان': "Dua for one who fears a ruler's injustice",
    'الدعاء على العدو': 'Dua against an enemy',
    'ما يقول من خاف قوماً': 'What to say when fearing a people',
    'دعاء من أصابه شك في الإيمان': 'Dua for one afflicted by doubt in faith',
    'الدعاء قضاء الدين': 'Dua for paying off debt',
    'دعاء الوسوسة في الصلاة والقراءة': 'Dua for whispers (waswasah) in prayer and recitation',
    'دعاء من استصعب عليه أمر': 'Dua when an affair is difficult',
    'ما يقول ويفعل من أذنب ذنباً': 'What to say and do when one commits a sin',
    'دعاء طرد الشيطان ووساوسه': 'Dua to repel Shaytan and his whispers',
    'الدعاء حينما يقع مالا يرضاه أو غلب على أمره': 'Dua when something disliked happens or one is overcome by a matter',
    'تهنئة المولود له وجوابه': 'Congratulating one for a newborn and the reply',
    'ما يعوذ به الأولاد': 'Dua for protecting children',
    'الدعاء للمريض في عيادته': 'Dua for the sick when visiting them',
    'فضل عيادة المريض': 'The virtue of visiting the sick',
    'دعاء المريض الذي يئس من حياته': 'Dua for the sick who has despaired of life',
    'تلقين المحتضر': 'Prompting the dying person (with the shahada)',
    'دعاء من أصيب بمصيبة': 'Dua for one struck by a calamity',
    'الدعاء عند إغماض الميت': 'Dua when closing the eyes of the deceased',
    'الدعاء للميت في الصلاة عليه': 'Dua for the deceased in the funeral prayer',
    'الدعاء للفرط في الصلاة عليه': 'Dua for a young child in the funeral prayer',
    'دعاء التعزية': 'Dua of condolence',
    'الدعاء عند إدخال الميت القبر': 'Dua when placing the deceased in the grave',
    'الدعاء بعد دفن الميت': 'Dua after burying the deceased',
    'دعاء زيارة القبور': 'Dua when visiting the graves',
    'دعاء الريح': 'Dua when the wind blows',
    'دعاء الرعد': 'Dua when hearing thunder',
    'من أدعية الاستسقاء': 'Duas for rain (istisqa)',
    'الدعاء إذا نزل المطر': 'Dua when rain falls',
    'الذكر بعد نزول المطر': 'Remembrance after the rain',
    'من أدعية الاستصحاء': 'Dua asking for clear weather',
    'دعاء رؤية الهلال': 'Dua when seeing the new crescent moon',
    'الدعاء عند إفطار الصائم': 'Dua when breaking the fast',
    'الدعاء قبل الطعام': 'Dua before eating',
    'الدعاء عند الفراغ من الطعام': 'Dua after finishing food',
    'دعاء الضيف لصاحب الطعام': 'Dua of a guest for the host',
    'الدعاء لمن سقاه أو إذا أراد ذلك': 'Dua for one who gives a drink',
    'الدعاء إذا أفطر عند أهل بيت': 'Dua when breaking the fast with a host family',
    'دعاء الصائم إذا حضر الطعام ولم يفطر': 'Dua of a fasting person when food is served but he does not break fast',
    'ما يقول الصائم إذا سابه أحد': 'What a fasting person says when insulted',
    'الدعاء عند رؤية باكورة الثمر': 'Dua when seeing the first fruits of the season',
    'دعاء العطاس': 'Dua when sneezing',
    'ما يقالُ للكافر إذا عطس فحمد الله': 'What to say to a non-Muslim when they sneeze and praise Allah',
    'الدعاء للمتزوج': 'Dua for the newly married',
    'دعاء المتزوج لنفسه ودعاء شراء الدابة': 'Dua of the newlywed for himself and when buying a riding animal',
    'الدعاء قبل إتيان الزوجة': "Dua before intimacy with one's spouse",
    'دعاء الغضب': 'Dua when angry',
    'دعاء من رأى مبتلى': 'Dua when seeing one afflicted with a trial',
    'ما يقال في المجلس': 'What to say in a gathering',
    'كفارة المجلس ومايختم به المجالس': 'Expiation of a gathering and how to conclude it',
    'الدعاء لمن قال غفر الله لك': "Dua for one who says 'may Allah forgive you'",
    'الدعاء لمن صنع إليك معروفاً': 'Dua for one who does you a favour',
    'ما يعصم به من الدجال': 'What protects one from the Dajjal',
    'الدعاء لمن قال إني أحبك في الله': "Dua for one who says 'I love you for the sake of Allah'",
    'الدعاء لمن عرض عليك ماله': 'Dua for one who offers you their wealth',
    'الدعاء لمن أقرض عند القضاء': 'Dua for a lender when repaying a loan',
    'دعاء الخوف من الشرك': 'Dua fearing shirk (polytheism)',
    'الدعاء لمن قال بارك الله فيك': "Dua for one who says 'may Allah bless you'",
    'دعاء كراهية الطيرة': 'Dua disliking bad omens',
    'دعاء ركوب الدابة': 'Dua when mounting an animal or vehicle',
    'دعاء السفر': 'Dua for travel',
    'دعاء دخول القرية أو البلدة': 'Dua when entering a town or city',
    'دعاء دخول السوق': 'Dua when entering the marketplace',
    'الدعاء إذا تعس المركوب': 'Dua if the mount stumbles',
    'دعاء المسافر للمقيم': 'Dua of a traveller for one staying behind',
    'دعاء المقيم للمسافر': 'Dua of one staying behind for a traveller',
    'التكبير والتسبيح في سير السفر': 'Takbir and tasbih while travelling',
    'دعاء المسافر إذا أسحر': 'Dua of a traveller in the last hours of the night',
    'الدعاء إذا نزل منزلا في سفر أو غيره': 'Dua when stopping at a place during travel or otherwise',
    'ذكر الرجوع من السفر': 'Remembrance when returning from travel',
    'ما يقول ويفعل من أتاه أمر يسره أو يكرهه': 'What to say and do when something pleasing or displeasing happens',
    'فضل الصلاة على النبي صلى الله عليه وسلم': 'The virtue of sending blessings on the Prophet ﷺ',
    'إفشاء السلام': 'Spreading the greeting of peace (salam)',
    'كيف يرد السلام على الكافر إذا سلم': 'How to reply to a non-Muslim who greets with salam',
    'دعاء صياح الديك ونهيق الحمار': 'Dua when hearing a rooster crow or a donkey bray',
    'دعاء نباح الكلاب بالليل': 'Dua when hearing dogs bark at night',
    'الدعاء لمن سببته': 'Dua for one whom you have reviled',
    'ما يقول المسلم إذا مدح المسلم': 'What a Muslim says when praising another Muslim',
    'ما يقول المسلم إذا زكي': 'What a Muslim says when praised',
    'كيف يلبي المحرم في الحج أو العمرة': 'How the pilgrim in ihram says the talbiyah for Hajj or Umrah',
    'التكبيرة إذا أتي الركن الأسود': 'Takbir when reaching the Black Stone',
    'الدعاء بين الركن اليماني والحجر الأسود': 'Dua between the Yemeni Corner and the Black Stone',
    'دعاء الوقوف على الصفا والمروة': 'Dua when standing on Safa and Marwah',
    'الدعاء يوم عرفة': 'Dua on the Day of Arafah',
    'الذكر عند المشعر الحرام': "Remembrance at al-Mash'ar al-Haram (Muzdalifah)",
    'التكبيرة عند رمي الجمار مع كل حصاة': 'Takbir when throwing the pebbles at the pillars',
    'ما يقول عند التعجب والأمر السار': 'What to say when amazed or something pleasing happens',
    'ما يفعل من أتاه أمر يسره': 'What to do when something pleasing happens',
    'ما يقول من أحس وجعاً في جسده': 'What to say when feeling pain in the body',
    'دعاء من خشي أن يصيب شيئاً بعينه': 'Dua for one who fears the evil eye has struck something',
    'ما يقال عند الفزع': 'What to say when alarmed (fright)',
    'ما يقول عند الذبح أو النحر': 'What to say when slaughtering or offering a sacrifice',
    'ما يقول لرد كيد مردة الشياطين': 'What to say to repel the plot of rebellious devils',
    'الاستغفار والتوبة': 'Seeking forgiveness and repentance',
    'فضل التسبيح والتحميد ، والتهليل ، والتكبير': 'The virtue of tasbih, tahmid, tahlil and takbir',
    'كيف كان النبي صلى الله عليه وسلم يسبح ؟': 'How the Prophet ﷺ used to glorify Allah',
    'من أنواع الخير والآداب الجامعة': 'Various kinds of goodness and comprehensive manners',
}

# Older OpenDua imports shipped some Indonesian headings; give them English
# titles too so no screen falls back to non-English chrome.
LEGACY_TITLES_EN: dict[str, str] = {
    'Doa Setelah Wudhu': 'Dua after wudu (ablution)',
    'Tasbih Setelah Sholat (33x)': 'Tasbih after the prayer (33×)',
    'Sholawat Ibrahimiyyah': 'Salawat Ibrahimiyyah (prayer on the Prophet of Ibrahim)',
    'Doa Perlindungan Pasca Sholat': 'Dua for protection after the prayer',
    'Doa Ketetapan Hati dalam Agama': 'Dua for steadfastness of the heart in the religion',
    'Doa Pertolongan dalam Beribadah': 'Dua for help in worship',
    'Doa Masuk Toilet': 'Dua when entering the toilet',
    'Doa Naik Kendaraan': 'Dua when boarding a vehicle',
    'Doa Sebelum Makan': 'Dua before eating',
    'Doa Sesudah Makan': 'Dua after eating',
    'Doa Memperindah Akhlak': 'Dua for beautiful character',
    'Doa Memakai Pakaian': 'Dua when putting on clothes',
    'Doa Masuk Masjid': 'Dua when entering the mosque',
    'Doa Ketika Sulit Tidur / Insomnia': 'Dua when unable to sleep (insomnia)',
    'Doa Terbangun karena Mimpi Buruk': 'Dua when waking from a bad dream',
    'Doa Saat Menghadapi Kesulitan': 'Dua when facing difficulty',
    'Doa Penghilang Duka & Cemas': 'Dua for removing sorrow and anxiety',
    'Doa Taubat & Pengakuan Dosa': 'Dua of repentance and confession of sin',
    'Doa Kesehatan & Afiat': 'Dua for health and well-being',
    'Doa Sholat Tahajud': 'Dua of the night prayer (tahajjud)',
    'Tasbih, Tahmid, Takbir Petang (100x)': 'Tasbih, tahmid and takbir in the evening (100×)',
    'Doa Masuk Rumah': 'Dua when entering the home',
    'Doa Perlindungan Diri dan Keluarga': 'Dua for protection of oneself and family',
    'Doa Sebelum Tidur': 'Dua before sleeping',
    'Ayat & Doa Sebelum Tidur (Al-Kafirun)': 'Verses and dua before sleeping (al-Kafirun)',
    'Doa Mensyukuri Nikmat': 'Dua in gratitude for blessings',
    'Doa Muhasabah Malam': 'Dua for nightly self-reflection (muhasabah)',
    'Doa Bangun Tidur': 'Dua when waking up',
    'Doa Keluar Rumah': 'Dua when leaving the home',
    'Doa Memohon Ilmu yang Bermanfaat': 'Dua asking for beneficial knowledge',
    'Tasbih, Tahmid, Takbir Pagi (33x)': 'Tasbih, tahmid and takbir in the morning (33×)',
    'Doa untuk Rezeki Halal dan Karier yang Berkah': 'Dua for lawful provision and a blessed career',
    'Doa Sebelum Belajar, Presentasi, atau Kerja': 'Dua before studying, presenting or working',
    'Doa Perlindungan Pagi': 'Dua for morning protection',
    'Doa Tetap Amanah Saat Kerja dan Kuliah': 'Dua to remain trustworthy at work and study',
    'Doa Keluar dari Gosip dan Drama Circle': 'Dua for freedom from gossip and toxic circles',
    'Doa Terhindar dari Pengaruh Buruk': 'Dua for protection from bad influences',
    'Doa Syukur atas Nikmat Kecil': 'Dua in gratitude for small blessings',
    'Doa untuk Orang Tua di Tengah Kesibukan': 'Dua for parents amid a busy life',
    'Doa untuk Teman dan Support System': "Dua for friends and one's support system",
    'Doa untuk Circle yang Membawa Kebaikan': 'Dua for friends who bring goodness',
    'Doa Saat Hubungan Lagi Renggang': 'Dua when a relationship is strained',
    'Doa Sebelum Reply dan Posting': 'Dua before replying and posting online',
}

ALL_TITLES_EN: dict[str, str] = {**DUA_TITLES_EN, **LEGACY_TITLES_EN}

ARABIC_RE = re.compile(r'[\u0600-\u06FF]')


def english_dua_title(title: str | None) -> str:
    """Return the English title for a Hisn al-Muslim heading.

    English titles pass through unchanged; Arabic headings map to their
    published English chapter name.
    """
    clean = (title or "").strip()
    if not clean:
        return ""
    mapped = ALL_TITLES_EN.get(clean)
    if mapped:
        return mapped
    if clean in DUA_TITLES_EN.values() or clean in LEGACY_TITLES_EN.values():
        return clean
    if not ARABIC_RE.search(clean):
        return clean
    # Tolerate whitespace or diacritic drift in imported headings.
    squashed = " ".join(clean.split())
    for ar, en in ALL_TITLES_EN.items():
        if " ".join(ar.split()) == squashed:
            return en
    return clean
