/** Written by art-source/prophet-world/build.py. Edit places.py and build again. */
export interface Place {
  id: string; slug: string; title: string; note: string; ref: string; chapter: string
  sky: 'day' | 'dawn' | 'dusk' | 'night' | 'storm' | 'cave' | 'deep'; weather: string; sound: string
  eye: [number, number, number]; look: [number, number, number]
  /** Where the ray of light stands for the prophet. */
  ray?: [number, number, number]
  /** A room or a cave, seen only from the front. */
  inside?: boolean
}

export const VERSION = 'f05234cc'

/** The name leaves of the tree, and what stands around it, in the order of the prophets. */
export const LEAVES: [number, number, number][] = [[-0.08, 3.23, 3.65], [-2.52, 4.71, 3.71], [2.61, 4.96, 3.53], [-4.33, 6.19, 3.79], [-0.35, 6.34, 3.49], [4.09, 6.53, 3.78], [-5.7, 7.7, 3.56], [-1.99, 7.84, 3.68], [1.63, 8.0, 3.68], [5.68, 8.14, 3.55], [-6.39, 9.2, 3.78], [-2.43, 9.3, 3.49], [2.02, 9.42, 3.79], [6.37, 9.55, 3.54], [-6.05, 10.71, 3.7], [-2.13, 10.85, 3.65], [1.82, 10.98, 3.58], [6.02, 11.1, 3.77], [-5.35, 12.18, 3.5], [-1.82, 12.39, 3.8], [1.82, 12.51, 3.52], [5.38, 12.64, 3.73], [-2.85, 13.94, 3.62], [2.91, 14.07, 3.61], [0.18, 15.59, 3.75]]
export const MARKS: [number, number, number][] = [[-9.6, -0.25, 13.6], [2, 8.15, -46], [23, 6.77, -52], [-42, 0.7, 32], [-58, 0.3, 12], [-14, 1.3, -34], [-28, 0.32, 47], [-4.6, -0.34, -31], [17, 1.05, 31], [34, -0.48, 18], [-43, 0.3, -21], [-11.6, 0.13, -13], [11.4, 0.27, -13.4], [-36, 0.36, -30], [12, 0.83, -47], [17, -0.04, -3.4], [-17.4, 0.33, -2.6], [40, 3.3, -62], [30, -0.13, 39], [-28, 0.86, 32], [56, 1.5, -30], [15.6, -0.38, 7.4], [-1.6, 0.08, 16.4], [8.4, 0.1, 14], [10, 1.3, -37]]

export const TREE = {"id": "tree", "slug": "", "title": "The tree of the prophets", "note": "", "ref": "", "chapter": "", "sky": "dusk", "weather": "fireflies", "eye": [0, 9.6, 31], "look": [0, 7.9, 0], "sound": "garden"} as unknown as Place

export const PLACES = {
  'adam': [
    {"id": "adam-garden", "slug": "adam", "title": "A garden, with rivers running through", "note": "The Garden itself no eye has seen. This is only a garden of the earth, to think of it by: shade, water, and fruit within reach.", "ref": "Qur'an 2:35, 20:118-119", "chapter": "Life in Paradise", "sky": "dawn", "weather": "petals", "eye": [0, 5, 16], "look": [0, 2.2, -2], "sound": "garden", "ray": [1, -1.36, -3]},
    {"id": "adam-field", "slug": "adam", "title": "The first grave", "note": "Two brothers had each made an offering. Afterwards a raven scratched at the ground, to show the one how to cover what he had done to the other.", "ref": "Qur'an 5:27-31", "chapter": "Habil and Qabil (Cain and Abel)", "sky": "dusk", "weather": "dust", "eye": [0, 4, 13], "look": [0, 1.2, -1], "sound": "wind"},
  ],
  'idris': [
    {"id": "idris-height", "slug": "idris", "title": "A high place", "note": "A man of truth, and a prophet, and Allah raised him to a high station. The lamp and the pen are from the old historians, who said that he was the first to write.", "ref": "Qur'an 19:56-57; the pen is tradition", "chapter": "A High Place", "sky": "night", "weather": "fireflies", "eye": [-2.4, 3.6, 8.4], "look": [0.6, 3.2, -1], "sound": "night", "ray": [-0.6, 1.55, -1.6]},
  ],
  'nuh': [
    {"id": "nuh-yard", "slug": "nuh", "title": "A ship on dry land", "note": "There was no sea there. Whenever the chiefs of his people went past they laughed at him, and he went on with the planks and the nails.", "ref": "Qur'an 11:37-40, 54:13", "chapter": "The Command to Build", "sky": "day", "weather": "dust", "eye": [-13, 9, 29], "look": [0, 4.2, -2], "sound": "wind", "ray": [-9.6, -0.01, 4.4]},
    {"id": "nuh-flood", "slug": "nuh", "title": "Waves like mountains", "note": "It sailed with them through waves like mountains, in the name of Allah, until the earth was told to swallow its water and the ship came to rest on Judi.", "ref": "Qur'an 11:41-44", "chapter": "The Great Flood", "sky": "storm", "weather": "rain", "eye": [-17, 7, 31], "look": [0, 4.4, 0], "sound": "rain", "ray": [0, 8, 0]},
  ],
  'hud': [
    {"id": "hud-iram", "slug": "hud", "title": "A tower on every height", "note": "Do you build on every high place, for show? he asked them. The wind was let loose on them for seven nights and eight days.", "ref": "Qur'an 26:128, 69:6-7, 89:6-8", "chapter": "Seven Nights and Eight Days", "sky": "dusk", "weather": "sand", "eye": [-4, 4.5, 18], "look": [0, 4, -3], "sound": "desert", "ray": [0, -0.01, 2]},
  ],
  'salih': [
    {"id": "salih-hijr", "slug": "salih", "title": "Houses cut from the mountain", "note": "A she-camel was sent to them as a sign; the commentators say that she came out of solid rock. One day the water was hers, and one day it was theirs.", "ref": "Qur'an 7:73-74, 26:155", "chapter": "A Day for Her and a Day for You", "sky": "day", "weather": "dust", "eye": [0, 5, 17], "look": [0, 3.4, -4], "sound": "desert", "ray": [-3, 0.04, 1]},
  ],
  'lut': [
    {"id": "lut-town", "slug": "lut", "title": "One house of believers", "note": "Travel in the last part of the night, and let none of you look back. One house left. At sunrise the town was turned upside down, and stones of baked clay rained on it.", "ref": "Qur'an 11:81-82, 15:65-74, 51:35-36", "chapter": "Walking and Not Looking", "sky": "night", "weather": "", "eye": [-3, 6.5, 16], "look": [1, 2, -3], "sound": "night", "ray": [0, 0.03, 1]},
    {"id": "lut-plain", "slug": "lut", "title": "The road out of the plain", "note": "A sign was left there for those who fear. The caravans of Makkah used to pass it, by morning and by night.", "ref": "Qur'an 37:137-138, 51:37", "chapter": "Two Tents and One Well Too Few", "sky": "dawn", "weather": "dust", "eye": [-3, 5, 15], "look": [0, 1.5, -4], "sound": "desert"},
  ],
  'shuayb': [
    {"id": "shuayb-market", "slug": "shuayb", "title": "The market of Madyan", "note": "Give full measure, he told them, and weigh with a true balance. Nobody there would have called himself a thief.", "ref": "Qur'an 11:84-85, 26:181-183", "chapter": "How a Thumb Can Lie", "sky": "day", "weather": "dust", "eye": [0, 4.6, 13], "look": [0, 1.7, -1.5], "sound": "courtyard", "ray": [0, 0.05, -1.6]},
  ],
  'ibrahim': [
    {"id": "ibrahim-stars", "slug": "ibrahim", "title": "I do not love what sets", "note": "A star, then the moon, then the sun. Each of them went down, and he turned his face to the One who had made them.", "ref": "Qur'an 6:75-79", "chapter": "Ibrahim's Search for Truth: From Stars to the One God", "sky": "night", "weather": "fireflies", "eye": [0, 3, 14], "look": [0, 5, -3], "sound": "night", "ray": [0, 1.43, -1]},
    {"id": "ibrahim-fire", "slug": "ibrahim", "title": "Be coolness and peace", "note": "They built the greatest fire they could, and threw him into it. O fire, it was told, be coolness and safety for Ibrahim.", "ref": "Qur'an 21:68-69", "chapter": "Breaking the Idols and the Trial of Fire", "sky": "dusk", "weather": "embers", "eye": [0, 6, 17], "look": [0, 2, -1], "sound": "fire", "ray": [0, -0.01, -2]},
    {"id": "ibrahim-house", "slug": "ibrahim", "title": "Raising the walls of the House", "note": "Father and son lifted the stones together, and as they worked they said: our Lord, accept this from us.", "ref": "Qur'an 2:127, 14:37", "chapter": "Building the Kaaba and Ibrahim's Eternal Legacy", "sky": "dawn", "weather": "dust", "eye": [-4, 5.5, 15], "look": [0, 1.8, -1], "sound": "dawn", "ray": [-3.4, 0.04, 1.6]},
  ],
  'ismail': [
    {"id": "ismail-zamzam", "slug": "ismail", "title": "Water in the valley", "note": "Seven times she had run between the two hills. Then she heard a sound, and there was water at the feet of her child.", "ref": "Qur'an 14:37, 2:158; hadith in Bukhari", "chapter": "The Archer of the Valley", "sky": "day", "weather": "dust", "eye": [0, 6.5, 16], "look": [0, 1.2, -2], "sound": "water", "ray": [-2.6, 0.0, -1]},
  ],
  'ishaq': [
    {"id": "ishaq-tent", "slug": "ishaq", "title": "Guests at noon", "note": "He brought them a roasted calf, and their hands did not reach for it. They had come with news of a son, and after him a grandson.", "ref": "Qur'an 11:69-73", "chapter": "The Laughter of Sarah", "sky": "day", "weather": "petals", "eye": [-2, 4, 13], "look": [0, 1.4, -1.4], "sound": "garden", "ray": [3.4, 0.02, 1]},
  ],
  'yaqub': [
    {"id": "yaqub-shirt", "slug": "yaqub", "title": "The scent of Yusuf", "note": "The caravan had only just left Egypt when he lifted his head. They laid the shirt over his face, and he could see again.", "ref": "Qur'an 12:94-96", "chapter": "The Scent on the Wind", "sky": "dawn", "weather": "petals", "eye": [-1, 4, 13], "look": [0.5, 1.8, -1.5], "sound": "wind", "ray": [-2.4, -0.02, 0.6]},
  ],
  'yusuf': [
    {"id": "yusuf-well", "slug": "yusuf", "title": "The bucket and the boy", "note": "A caravan stopped, and sent someone to draw water. He let down his bucket, and cried out: good news!", "ref": "Qur'an 12:10-19", "chapter": "The Bucket and the Boy", "sky": "dusk", "weather": "dust", "eye": [-2, 4.2, 13], "look": [0, 1.5, -1], "sound": "desert", "ray": [0, -0.0, -1]},
    {"id": "yusuf-prison", "slug": "yusuf", "title": "The prison", "note": "Companions of the prison, he called them. He stayed there for some years, and when the king sent for him he asked for the truth to be told first.", "ref": "Qur'an 12:36-42, 12:50", "chapter": "Two Dreams in a Locked Room", "sky": "cave", "weather": "motes", "eye": [0, 3, 9.5], "look": [0, 2.2, -1.4], "sound": "cave", "ray": [0, -0.01, -1.6], "inside": true},
    {"id": "yusuf-granary", "slug": "yusuf", "title": "The storehouses of Egypt", "note": "Set me over the storehouses of the land, he said; I am a knowing guardian. Seven years of plenty went in at the top, for the seven that would follow.", "ref": "Qur'an 12:47-49, 12:55", "chapter": "Let Me Ask the Women First", "sky": "day", "weather": "dust", "eye": [-3, 6.5, 17], "look": [0, 2.4, -2], "sound": "courtyard", "ray": [0, 0.0, 1.4]},
  ],
  'ayyub': [
    {"id": "ayyub-spring", "slug": "ayyub", "title": "Strike with your foot", "note": "Here is a cool bath, he was told, and a drink. The water came up where he struck the ground, and what had been taken was given back.", "ref": "Qur'an 38:41-43; golden locusts in Bukhari", "chapter": "Gold Falling Like Locusts", "sky": "dawn", "weather": "gold", "eye": [0, 4, 13], "look": [0, 1.4, -1.5], "sound": "water", "ray": [-1.8, -0.46, -0.6]},
  ],
  'dhul-kifl': [
    {"id": "dhul-kifl-lamp", "slug": "dhul-kifl", "title": "The door at noon", "note": "He is named among the patient and among the best. The story of the knocking at his door comes from the early Muslims, and is told only as tradition.", "ref": "Qur'an 21:85, 38:48; the story is tradition", "chapter": "The Man Who Was Woken Up", "sky": "dusk", "weather": "motes", "eye": [0, 3, 11], "look": [0, 1.9, -1.5], "sound": "courtyard", "ray": [0, 0.0, -1]},
  ],
  'musa': [
    {"id": "musa-nile", "slug": "musa", "title": "A basket on the river", "note": "Cast him into the chest, his mother was told, and cast it into the river. The current carried it toward the last house on earth she would have chosen.", "ref": "Qur'an 20:39, 28:7-9", "chapter": "A Mother's Trust on the Nile", "sky": "dawn", "weather": "mist", "eye": [-3, 3.4, 14], "look": [0, 1.4, -2], "sound": "water", "ray": [-9, -1.23, 7]},
    {"id": "musa-madyan", "slug": "musa", "title": "The well at Madyan", "note": "He watered their flock for them, went back to the shade, and said: my Lord, I am in need of whatever good You send me.", "ref": "Qur'an 28:22-24", "chapter": "The Well at Madyan", "sky": "day", "weather": "dust", "eye": [-2, 5, 15], "look": [0, 1.6, -1.5], "sound": "water", "ray": [-2.4, -0.01, 0.4]},
    {"id": "musa-tur", "slug": "musa", "title": "A fire on the mountain", "note": "Stay here, he told his family; I have seen a fire. And when he came to it he was called: O Musa, I am your Lord. Take off your sandals.", "ref": "Qur'an 20:10-14, 28:29-30", "chapter": "Fire in the Valley of Tuwa", "sky": "night", "weather": "embers", "eye": [-3, 3.6, 13], "look": [1.5, 3, -2.4], "sound": "fire", "ray": [-2, -0.03, 1.4]},
    {"id": "musa-court", "slug": "musa", "title": "The staff and the ropes", "note": "They threw down their ropes and their staffs, and by their magic these seemed to move. Then he threw down his, and it swallowed all that they had faked. The ones who knew the craft best were the first to fall in prostration.", "ref": "Qur'an 7:115-120, 20:66-70, 26:44-46", "chapter": "The Court of the Magicians", "sky": "day", "weather": "motes", "eye": [-1.5, 5.6, 12.5], "look": [0, 1.7, -3.4], "sound": "courtyard", "ray": [-3, -0.03, 2]},
    {"id": "musa-sea", "slug": "musa", "title": "The sea parted", "note": "Strike the sea with your staff, he was told. It split, and each side stood up like a great mountain, with a dry road between.", "ref": "Qur'an 26:63, 20:77", "chapter": "The Night of the Sea", "sky": "storm", "weather": "spray", "eye": [0.6, 6.4, 25], "look": [0, 4.6, -8], "sound": "sea", "ray": [-3, 0.82, 11.4]},
    {"id": "musa-springs", "slug": "musa", "title": "Twelve springs from a rock", "note": "He struck the stone, and twelve springs burst out of it, and every tribe knew its own place to drink.", "ref": "Qur'an 2:60, 7:160", "chapter": "Bread from the Sky", "sky": "day", "weather": "dust", "eye": [0, 7, 17], "look": [0, 2, -2], "sound": "water", "ray": [-3, 0.02, 1.6]},
  ],
  'harun': [
    {"id": "harun-camp", "slug": "harun", "title": "Forty nights below the mountain", "note": "Take my place among my people, Musa had said to him, and do right. Up above, the mountain had gone into the cloud.", "ref": "Qur'an 7:142, 20:90", "chapter": "Forty Nights in Charge", "sky": "dusk", "weather": "", "eye": [-2, 4.5, 21], "look": [0, 8.4, -8], "sound": "wind", "ray": [0, 0.03, 0]},
  ],
  'dawud': [
    {"id": "dawud-forge", "slug": "dawud", "title": "Iron made soft", "note": "We made iron soft for him: make coats of mail, and measure the links well. When he praised Allah the mountains and the birds praised with him.", "ref": "Qur'an 34:10-11, 38:18-19", "chapter": "The Price of a Coat of Mail", "sky": "dawn", "weather": "embers", "eye": [-1, 4, 13], "look": [0, 2.2, -2], "sound": "fire", "ray": [-2, 0.0, 0]},
  ],
  'sulayman': [
    {"id": "sulayman-ants", "slug": "sulayman", "title": "The valley of the ants", "note": "O ants, one of them said, go into your homes, so that Sulayman and his soldiers do not crush you without noticing. And he smiled at her words.", "ref": "Qur'an 27:18-19", "chapter": "The Song of the Hoopoe", "sky": "day", "weather": "petals", "eye": [0, 1.8, 9], "look": [0, 1.3, -2], "sound": "garden", "ray": [-7, -0.12, -12]},
    {"id": "sulayman-throne", "slug": "sulayman", "title": "The throne of Saba", "note": "Before your glance returns to you, he was told, and there it stood before him. This is from the favour of my Lord, he said. The Qur'an calls it only a great throne; the gold and the jewels are how the old histories pictured it.", "ref": "Qur'an 27:23, 27:38-42; its materials are tradition", "chapter": "The Throne Before Her Eyes", "sky": "dusk", "weather": "gold", "eye": [-4, 5.6, 16], "look": [0, 3.6, -2], "sound": "courtyard", "ray": [-4.6, 0.0, 2]},
    {"id": "sulayman-wind", "slug": "sulayman", "title": "The wind and the spring of copper", "note": "The wind carried him, its morning a month and its evening a month, and a spring of copper flowed for him. They made for him what he wished: high halls, basins like reservoirs, and cauldrons fixed in their places.", "ref": "Qur'an 34:12-13, 38:36-38", "chapter": "The Wind, the Jinn and the Copper", "sky": "dawn", "weather": "sand", "eye": [-6, 7.5, 18], "look": [0, 3.4, -3], "sound": "wind", "ray": [-1, 0.06, -6]},
    {"id": "sulayman-palace", "slug": "sulayman", "title": "A floor like water", "note": "She thought it was a pool, and gathered up her skirts. It was a palace paved with glass, and there she said: I submit, with Sulayman, to Allah.", "ref": "Qur'an 27:44", "chapter": "A Floor Like Water", "sky": "dusk", "weather": "motes", "eye": [-5, 8.5, 20], "look": [0, 5, -5], "sound": "courtyard", "ray": [0, -0.02, -11.4]},
  ],
  'ilyas': [
    {"id": "ilyas-rain", "slug": "ilyas", "title": "Rain over a dry land", "note": "Do you call upon Baal, he asked them, and leave the best of creators? The drought, and the cloud that ended it, are from the old histories.", "ref": "Qur'an 37:123-126; the drought is tradition", "chapter": "When the Rain Forgot the Road", "sky": "storm", "weather": "rain", "eye": [-3, 5, 16], "look": [0, 3, -4], "sound": "rain", "ray": [-1, -0.05, 0]},
  ],
  'alyasa': [
    {"id": "alyasa-palms", "slug": "alyasa", "title": "Planting for someone else", "note": "Allah favoured him above the worlds, and tells us nothing of what he did. Somebody kept the ground open in the bad years.", "ref": "Qur'an 6:86, 38:48", "chapter": "Work Without Applause", "sky": "dawn", "weather": "mist", "eye": [0, 4.4, 14], "look": [0, 2, -2], "sound": "garden", "ray": [-3.4, 0.02, 0]},
  ],
  'yunus': [
    {"id": "yunus-ship", "slug": "yunus", "title": "The lot falls on him", "note": "He had gone off in anger, to a laden ship. They drew lots, and he was among those who lost.", "ref": "Qur'an 37:139-142", "chapter": "The Lot Falls Three Times", "sky": "storm", "weather": "rain", "eye": [-11, 4.6, 22], "look": [0, 3.4, -1], "sound": "sea", "ray": [2, 2.4, -2]},
    {"id": "yunus-depths", "slug": "yunus", "title": "Three darknesses", "note": "Night, and the sea, and the belly of the fish. He called out in them: there is no god but You; glory be to You; I have been one of the wrongdoers.", "ref": "Qur'an 21:87-88", "chapter": "What the Darkness Heard", "sky": "deep", "weather": "bubbles", "eye": [-5, 4.6, 21], "look": [0, 5.6, -4], "sound": "deepsea", "ray": [1.5, 5.2, -5]},
    {"id": "yunus-gourd", "slug": "yunus", "title": "A leaf for a roof", "note": "He was cast out on an open shore, and he was ill. And a gourd vine was made to grow over him.", "ref": "Qur'an 37:145-148", "chapter": "A Leaf for a Roof", "sky": "dawn", "weather": "mist", "eye": [-2, 3.4, 12], "look": [0, 1.3, -1.4], "sound": "sea", "ray": [-0.4, -0.02, -0.2]},
  ],
  'zakariyya': [
    {"id": "zakariyya-mihrab", "slug": "zakariyya", "title": "Fruit out of season", "note": "Whenever he came in to her in the prayer room he found that she had provision there. From where is this, Maryam? It is from Allah.", "ref": "Qur'an 3:37-39, 19:2-7", "chapter": "A Voice Kept Low", "sky": "cave", "weather": "motes", "eye": [0, 3.2, 10.5], "look": [0, 2.6, -2], "sound": "cave", "ray": [0, 0, -2.4], "inside": true},
  ],
  'yahya': [
    {"id": "yahya-river", "slug": "yahya", "title": "Peace upon him", "note": "O Yahya, hold to the Book with strength. We gave him wisdom while he was a child, and tenderness from Us, and purity.", "ref": "Qur'an 19:12-15", "chapter": "The Boy Who Would Not Come Out to Play", "sky": "dawn", "weather": "petals", "eye": [0, 3.8, 13], "look": [0, 1.8, -2], "sound": "garden", "ray": [-2.4, -0.01, 0.4]},
  ],
  'isa': [
    {"id": "isa-palm", "slug": "isa", "title": "The trunk of the palm", "note": "Do not grieve, she heard. Your Lord has put a stream beneath you. Shake the trunk of the palm toward you, and it will drop ripe dates.", "ref": "Qur'an 19:23-26", "chapter": "The Birth Under the Palm Tree and the Infant Speaks from the Cradle", "sky": "dawn", "weather": "petals", "eye": [-1, 3.6, 14], "look": [0, 2.9, -1.4], "sound": "water", "ray": [0.6, -0.95, -0.2]},
    {"id": "isa-table", "slug": "isa", "title": "A table from heaven", "note": "Our Lord, send down to us a table from heaven, to be a feast for the first of us and the last. He made birds of clay too, and they flew, by the leave of Allah.", "ref": "Qur'an 5:110-115", "chapter": "The Table on the Shore", "sky": "dusk", "weather": "petals", "eye": [0, 4.4, 13], "look": [0, 1.5, -1.5], "sound": "sea", "ray": [0, -0.06, -2.6]},
  ],
  'muhammad': [
    {"id": "muhammad-elephants", "slug": "muhammad", "title": "The Year of the Elephant", "note": "Before he was born, an army came from Yemen with elephants to pull down the House. It never reached it. Birds came in flocks, throwing stones of baked clay, and left the army like eaten straw. The Kaaba stood untouched.", "ref": "Qur'an 105:1-5", "chapter": "The Orphan's House", "sky": "day", "weather": "dust", "eye": [-9, 8, 30], "look": [1, 3.4, -2], "sound": "desert"},
    {"id": "muhammad-makkah", "slug": "muhammad", "title": "The valley of the House", "note": "He was born in this valley, in the Year of the Elephant, and grew up an orphan. His people called him al-Amin, the one who keeps faith.", "ref": "Qur'an 93:6, 106:1-4", "chapter": "The Orphan's House", "sky": "dawn", "weather": "dust", "eye": [-3, 9, 19], "look": [0, 2, -2], "sound": "dawn", "ray": [3.6, -0.0, 1.4]},
    {"id": "muhammad-hira", "slug": "muhammad", "title": "The cave of Hira", "note": "He used to go up alone, for nights at a time. In one of them, in Ramadan, the first word came down: Read, in the name of your Lord.", "ref": "Qur'an 96:1-5, 97:1", "chapter": "The Cave and the First Word", "sky": "night", "weather": "motes", "eye": [-3, 3.6, 11], "look": [0.6, 2.6, -2], "sound": "cave", "ray": [0.6, 0.06, -2.2]},
    {"id": "muhammad-aqsa", "slug": "muhammad", "title": "The farthest mosque", "note": "In a single night he was taken from the Sacred Mosque to the farthest mosque, whose surroundings Allah has blessed. There he led the prophets in prayer.", "ref": "Qur'an 17:1; hadith in Muslim", "chapter": "The Luminous Night", "sky": "night", "weather": "fireflies", "eye": [-5, 9.5, 17], "look": [0, 1.6, -4], "sound": "night", "ray": [0, 0, -6.6]},
    {"id": "muhammad-thawr", "slug": "muhammad", "title": "Two in the cave", "note": "Do not grieve, he told his companion; Allah is with us. The searchers stood so near that they could have looked down and seen them.", "ref": "Qur'an 9:40; hadith in Bukhari; the web and the doves are from weaker reports in the books of sirah", "chapter": "The Grotto of Thawr", "sky": "dusk", "weather": "dust", "eye": [-3, 4.4, 14], "look": [0, 2.4, -2], "sound": "cave", "ray": [0.2, 0.02, -2.4]},
    {"id": "muhammad-madinah", "slug": "muhammad", "title": "A mosque of palm trunks", "note": "Its walls were mud brick, its pillars palm trunks, its roof palm branches. When a new pulpit was made, the trunk he used to lean on wept.", "ref": "Qur'an 9:108; hadith in Bukhari", "chapter": "The Tree That Missed Him", "sky": "day", "weather": "petals", "eye": [-2, 6.5, 15], "look": [0, 1.8, -2.4], "sound": "garden", "ray": [-0.6, -0.01, -3.2]},
    {"id": "muhammad-badr", "slug": "muhammad", "title": "The wells of Badr", "note": "They were a little over three hundred, and few of them had a mount. He stood all night in prayer beneath a shelter, until his cloak fell from his shoulders.", "ref": "Qur'an 3:123, 8:9-11; hadith in Muslim", "chapter": "The Dawn of Badr", "sky": "dawn", "weather": "mist", "eye": [-3, 5.4, 16], "look": [0, 1.6, -2], "sound": "desert", "ray": [-6.2, -0.01, -1.4]},
    {"id": "muhammad-arafat", "slug": "muhammad", "title": "The plain of Arafat", "note": "Your blood and your property are as sacred as this day of yours, he told them. And there it came down: today I have perfected your religion for you.", "ref": "Qur'an 5:3; hadith in Muslim", "chapter": "The Farewell Pilgrimage and the Last Dawn", "sky": "dusk", "weather": "dust", "eye": [-3, 7, 19], "look": [0, 3, -6], "sound": "desert", "ray": [0, 0.84, -6]},
  ],
} as unknown as Record<string, Place[]>
