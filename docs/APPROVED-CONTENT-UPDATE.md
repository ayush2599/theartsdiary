# Approved artwork content update

**Status: APPLIED to Firebase on 2026-12-27T17:45:29.918Z. Verified 28 active works, five retired posts and all 33 images preserved. The catalog was rebuilt.**

The approved batch turns 33 posts into 28 works, retaining all 33 images. Five redundant public posts retire after their complete backup is saved. Original Storage objects are never removed. The canonical records retain the richer descriptions.

Confirmed corrections: Scarce uses 2018; The Purr-fect Pair, Black Spider-Man and Shrinkhala Khatiwada use A4; The Boy Who Lived and Forever Love use A5; cupcake pencils are Faber-Castell Polychromos. Sonu/Shreya presentation dates remain 14 February 2019/2020 in their descriptions. Priyal Gor works remain separate.

Names use consistent spelling and capitalization. Redundant Portrait/Collab suffixes, surrounding quotation marks, trailing spaces and the cupcake subtitle are removed; existing subtitles/series use an em dash. Creative titles are preserved. Description paragraphs are followed by consistent production-detail labels. Paper/tools/time/reference/collaboration facts and the Forever Love poem are retained. Conflicting size lines are removed after applying the confirmed sizes.

Merged records preserve their source Instagram links; detail pages can display the additional links. Works covers use the standalone artwork images; current Sonu/Shreya Home featured photographs remain selected.

## Apply

From the repo terminal:

~~~powershell
npm.cmd run update:artworks -- --apply migration-artifacts/approved-content-v1/plan.json
~~~

Enter your Firebase admin email and password locally. The password is hidden and not saved. The entire 28-update/5-retirement batch is one Firestore transaction. Records changed since preparation cause the whole batch to stop without applying partial changes. A rerun detects a completed update. The filter catalog is rebuilt from current data afterwards. If catalog access fails, rerun after fixing the account permissions; do not alter the plan.

## Verify or roll back

~~~powershell
npm.cmd run update:artworks -- --verify migration-artifacts/approved-content-v1/plan.json
npm.cmd run update:artworks -- --rollback migration-artifacts/approved-content-v1/plan.json
~~~

Rollback restores all 33 original records and fields from the backup. It refuses to overwrite any edits made after applying. Keep the entire plan directory together. Environment files and migration-artifacts remain ignored by Git.

## Resulting works

| Title | Size | Images |
|---|---|---|
| Stephen Hawking | 6 × 2 ft | 2 |
| Hyperrealistic Eye | A5 | 1 |
| Shah Rukh Khan — Miniature | 2.1 × 3 cm | 1 |
| Sunil Chhetri | 6 × 4 ft | 1 |
| The Purr-fect Pair | A4 | 1 |
| Neon | — | 1 |
| Chester Bennington | 8 × 2 ft | 1 |
| Backpack — Inktober 2024 | A5 | 1 |
| The Beauty Within | 29.7 × 42 cm | 1 |
| The Teeth — Inktober 2020 | A5 | 1 |
| Oops! I Ate the Art | A5 | 1 |
| Kid Goku | — | 1 |
| Priyal Gor | A3 | 1 |
| The Witcher | 6 × 4 ft | 2 |
| Black Spider-Man | A4 | 1 |
| Armour — Inktober 2020 | A5 | 1 |
| Priyal Gor | A5 | 1 |
| The Boy Who Lived | A5 | 1 |
| Discover — Inktober 2024 | A5 | 1 |
| Sonu Nigam | A3 | 2 |
| Moon — The Therapy | A5 | 1 |
| Scarce | 6 × 4 ft | 2 |
| Realistic Glass Cup | A4 | 1 |
| Shrinkhala Khatiwada | A4 | 1 |
| Shreya Ghoshal | A3 | 2 |
| The Lady in a Saree | A5 | 1 |
| Forever Love | A5 | 1 |
| The Scarlet Witch | — | 1 |

## Complete approved descriptions

### Stephen Hawking

Created in collaboration with TFAC.

Making this tribute artwork to the genius, Stephen Hawking was an honour for all the immense contribution he made to the field of physics and quantum science, be it his proof on the existence of black holes or the theory on quantum gravitation.

This artwork was probably the most challenging one from all the works at TFAC, especially for all the hard work the whole team had put up to create this work in just 4 days.

### Hyperrealistic Eye

Made this sketch as a practice work. An eye is very complex and beautiful. It can express many emotions and thoughts without words. That’s why I decided to challenge myself and sketch a hyper realistic human eye using only charcoal on an A5 size paper. This was a new experience for me, as I usually prefer using graphite on paper or work with charcoal on larger scales wooden boards and the techniques required are different. I wanted to try out different ways and see how much detail I could achieve with only charcoal on paper, and I’m happy with the result. I hope you like it too.

Materials: Camel Charcoal stick
Paper: Brustro sketchpad
Time: 5+ hours

### Shah Rukh Khan — Miniature

'Ammi jaan kehti thi koi dhandha chota nahi hota, aur dhandhe se bada koi dharm nahi hota'

@iamsrk

Time: 3 hours
Inspired by: @sushmitkishore

I always wanted to try out doing miniature sketch after I saw @sushmitkishore doing sketches smaller than a centimetre which seemed quite impossible with naked eyes. I even abandoned the idea of trying this multiple times as it seemed nowhere possible.

But after trying this artwork, it seems very much possible. This is a skill that I shall master soon. All it takes is effort to try and patience! And what could be better than starting with SRK.

### Sunil Chhetri

A tribute to Sunil Chhetri, created in collaboration with TFAC.

Sharing all the series of artwork from TFAC as getting to work on all these life-sized artworks was the best part of being there!

Kudos to the team who worked along with me on this artwork 👏❤️

Do check them out as they are amazing!

Surface: Wooden plank

### The Purr-fect Pair

Started this artwork almost 4 months back and had taken a long break in between as not every day you feel equally inspired. Picked up my pencil again recently and there couldn't have been a better therapy to deal with all the lows.

Making this artwork was challenging and fun to work on the fur details, especially since I made an art after long and never sketched animals before. But I’m quite proud of how it turned out and I hope you like it too.

Materials: Mars Lumograph
Paper: Brustro sketchpad
Time: approximately 25 hours

### Neon

Here's my second attempt into digital art. Picking up this artwork was a tough decision and equally challenging, but I have enjoyed every single minute spent on this work and this medium ❤️

Tools: Adobe Photoshop
Time: 15 hours
Reference: Pinterest

🔹 No digital pen/tablet, solely made using mouse

### Chester Bennington

A tribute to the Linkin Park frontman, lead singer, and musician Chester Bennington this Riviera ✨

Almost a month of dedication with such amazing artists at VIT and this is the end result we produced!!

It was a really great experience and a great place to learn working with such talented people ❣️

Couldn't be enough grateful to TFAC for giving me an opportunity to work on this piece!

### Backpack — Inktober 2024

Under the stars, where the journey pauses but never ends. ✨

Inktober 2024 · Day 1 · Backpack

### The Beauty Within

Beginning my 2022 posts with the piece that I finished recently, and to many more coming this year 🥂

Started this artwork in July 2019 and this remained in my pending works for a long time. Was fortunate enough that the pandemic and lockdown allowed me to complete this piece.

Paper: Canson C'a grain 180 gsm
Time: 110+ hours
Reference: Iron Cage by Silvio Giannini

This artwork has been the most challenging and fun to work with considering the amount of details and textures it has.

Working on this artwork was all about observing and understanding all the little details, exploring different techniques, revisiting and redoing multiple times and yet keeping my patience.

Honestly, was very much doubtful on how much I can achieve in this, but super satisfied with the outcome. Hope you all love it as well ❤️

### The Teeth — Inktober 2020

An Inktober 2020 artwork created for the prompt 'Teeth'.

### Oops! I Ate the Art

Hello everyone! I'm excited to unveil my first artwork of 2024, and this time, it's bursting with color! You're familiar with my monochrome sketches and a few illustrations, but diving into the world of colored artwork has been a thrilling and challenging journey for me. It's something I've been eager to explore for a very long time and here's my first attempt in trying out the Faber-Castell Polychromos coloured pencils.

Transitioning from a monochrome medium, where layering shades, blending, and detailing have their unique methods, was initially overwhelming. Embarking on this project, I faced both the excitement of challenge and the thrills of a creative roller-coaster. Exploring different art mediums taught me a big lesson: it's not the tools, but your vision and skills that truly bring art to life. Each medium is an exciting journey to express your unique ideas!

After a journey filled with fun, stress, and immense learning, I'm proud to present this final photorealistic piece to you all. I hope you enjoy this vibrant departure from my usual style as much as I enjoyed creating it!

Materials: Faber-Castell Polychromos coloured pencils
Paper: Brustro sketchpad
Time: 20+ hours

### Kid Goku

Here's my first attempt into Digital Art, made specifically for the TFAC Art Challenge themed 'Anime' which I made a year back.

Exploring a new medium had never been so much fun and intriguing, and this is what it led into creation.

There couldn't be anything better that I could have made other than Goku when it's anime, for the all-time fan I've been.

Tools: Adobe Photoshop
Time: 20 hours
Reference: Salvador

🔹 No digital pen/tablet, solely made using mouse

### Priyal Gor

Art to me has always been about making something that I love and enjoy the whole process of creating it. It's all about the expression of an emotion.

### The Witcher

Determination, excitement, confusion, backache & sleepless nights lead to the creation of this amazing artwork!

This is my last artwork from my 4 years at TFAC! I'll surely miss working on an artwork at this scale with so many talented people at a place, bunking almost all the classes with days and nights of work to finish these artwork and setting up these at early sleepless mornings for open exhibition.

Couldn't be thankful enough to @thefineartsclubvit for letting me work with all the amazing artists throughout the years and making me confident enough in working and creating amongst the most challenging & hyper-realistic artworks possible.

Surface: Wooden plank
Time: 7 days
Collaboration: @thefineartsclubvit
Artwork date: Feb, 2020

### Black Spider-Man

'No one can win every battle,

But no man should fall without a Struggle!' - Peter Parker 🕷️

### Armour — Inktober 2020

An Inktober 2020 illustration of Batman's armour.

### Priyal Gor

A portrait study of Priyal Gor, exploring expression and subtle tonal detail.

### The Boy Who Lived

Daniel Radcliffe, aka Harry Potter

As I have always been fascinated by the amazing Harry Potter books by J.K. Rowling and its movies, in fact I still am. I am sure like me, many of you must have tried grabbing a stick and trying out the 'Expelliarmus' spell or make stuffs fly with 'Wingardium Leviosa'. Being such a big fanboy of the Harry Potter series, I had to make this artwork.

And I absolutely love the invert art technique and the kind of outcome this brings. Hope you all like it as well 😊

Paper: Brustro Sketchpad

### Discover — Inktober 2024

Beneath the vines and stone, secrets of the past await. 🌿🏛️

Inktober 2024 · Day 2 · Discover

### Sonu Nigam

'Speechless' and 'Expressionless' when I think of this dream come true moment ❤️

Presented on 14 February 2019
I lived My Dream of meeting and presenting my portrait sketch to the Legendary singer, Sonu Nigam. @sonunigamofficial

The person whose songs I've grown up listening to and always idolized was standing this close to me and I presented this sketch to him. It's still something that I can't believe in my senses.

This moment for me was for sure 'The best moment' of my life.

Always indebted to @thefineartsclubvit and @vellore_vit for making this happen ❤️

### Moon — The Therapy

The moon for me has always been more than just a celestial body. It's something that I look up to on all the bad days, on all good ones and basically on all days thinking of all the good things in life to be grateful for. And on the days when the moon is not visible, there's always a feeling of missing. But not so much anymore, I have my new artwork now that I can always look at 😅

This piece is dedicated to all the moon lovers out there who just feel peaceful staring at the moon 🌒🤍

Hope you like the artwork!

Paper: Brustro sketch pad @brustro_official
Time: A swift 3 hours

### Scarce

This artwork is amongst my most favorite from all the artworks I've made at TFAC.

Learning about contrast, shading, details, working in restricted time, and putting up this artwork in less than 8 days, it was all an amazing experience ✨

Kudos to the team who worked along with me on this artwork 👏❤️

Surface: Wooden plank
Original artwork: @arinze
Collaboration: @thefineartsclubvit
Artwork date: Oct, 2018

### Realistic Glass Cup

An early realism study of a glass of water, exploring transparency and reflections.

### Shrinkhala Khatiwada

Shrinkhala Khatiwada - Miss Nepal 2018 @shrinkhala_

This isn't the best one I have made but surely the one I enjoyed working on.

Paper: Canson C'a grain 180 gsm

### Shreya Ghoshal

Dreams Come True!

Presented on 14 February 2020
Another beautiful memory written to the pages of my life 💖

From listening to her songs in loop every single time, to watching her mesmerizing and magical live performance, and presenting her portrait standing so close to one of the legends of Indian music, Shreya Ghoshal, I have lived my DREAM.

It's more than a blessing 😇

@shreyaghoshal ❤️

Couldn't be thankful enough to @thefineartsclubvit for making this possible ❤️

### The Lady in a Saree

Sketched this serene portrait as a way to unwind and reconnect with art and therapy amidst the chaos - my happy therapy 🤍

In frame @priyalgor2, you in saree is simply breathtaking, inspiring every stroke of my pencil 😍

### Forever Love

Together shall we live
walking hand in hand
through the storm and wind
and across all hurdles
shall we pass, with a smile
falling in love every day
as the petals fall.

Chose this artwork especially to challenge myself to try something tougher and something I could relate to this time. And it surely has been amongst the toughest work I have done so far, specifically for the amount of details that I had to include in a small size paper.

Despite the challenge and the time I spent on this, it has been equally satisfying and totally worth the effort.

Materials: Mars Lumograph
Paper: Brustro sketchpad (by @creativehandsartmaterials)
Time: 70+ hours
Reference: From @romiegraphy clicks

### The Scarlet Witch

Wanda Maximoff / Scarlet Witch aka Elizabeth Olsen

Working on a piece of art using two different mediums or even art styles is something I wanted to try for a long time. After watching WandaVision, which shows a pretty nice transition of story and characters from B/W to color, I wanted to try my idea on this piece. So here it is, my first mixed media work using traditional pencils and modern digital painting!

Each of the halves had its own challenges, yet both were pretty fun to work on. I am pretty happy with the result, and will surely be trying more of mixed media. What do you all think?

Left half: Mars Lumograph Graphite pencils
Right half: Adobe Photoshop using mouse
Time: 40 hours


## Security finding

The approved Firestore transaction succeeded in a fresh Node process without a Firebase Auth sign-in. Write access for myWorks and gallery must be restricted to the admin account. No rules were changed as part of the content update.
