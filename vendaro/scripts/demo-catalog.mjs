// Invented suppliers and products for a local database. [name, description] in each language; some have one language only, on purpose.
const all = ["embroidery", "printing", "labels", "colours"];
export const catalog = [
  {
    en: "Demo Nile Headwear", ar: "النيل لأغطية الرأس (تجربة)", track: "own_factory", city: "cairo",
    about: { en: "We cut, sew and embroider caps in our own workshop. Two sewing lines and eight embroidery heads.", ar: "نقص ونخيط ونطرّز الكابات في ورشتنا. لدينا خطّا خياطة وثماني رؤوس تطريز." },
    products: [
      { category: "caps", en: ["Structured six-panel cap", "Cotton twill cap with a firm front, curved peak and metal buckle.\nFront embroidery up to 12 cm wide."], ar: ["كاب مقوّى من ست قطع", "كاب قطن تويل بواجهة ثابتة وحافة منحنية وإبزيم معدني.\nتطريز أمامي بعرض حتى 12 سم."], moq: 100, price: [90, 120], lead: [14, 21], options: all, colours: ["#2c3550", "#7a8199", "#9b4a3f"] },
      { category: "caps", en: ["Washed dad cap", "Soft unstructured cap, enzyme washed."], ar: ["كاب قطن مغسول", "كاب ناعم بدون تقوية، قماش مغسول."], moq: 200, price: [75, 95], lead: [14, 25], options: ["embroidery", "labels"], colours: ["#8c8f7a", "#51607a"] },
      { category: "caps", en: ["Mesh trucker cap", "Foam front, mesh back, snap closure."], ar: ["كاب شبك", "واجهة إسفنج وظهر شبك وإغلاق كبس."], moq: 300, price: [2.1, 2.8], currency: "USD", lead: [20, 30], options: ["printing", "colours"], colours: ["#365a52"] },
      { category: "caps", en: ["Bucket hat", null], ar: ["قبعة باكت", null], moq: 150, lead: [18, 28], options: all, colours: ["#a08455"], status: "not_taking_orders" },
      { category: "caps", en: ["Kids cap", "Smaller size, soft peak."], ar: ["كاب أطفال", "مقاس أصغر وحافة لينة."], moq: 200, price: [70, 85], lead: [14, 21], colours: ["#6d5a8a"], status: "draft" },
    ],
  },
  {
    en: "Demo Delta Knitwear", ar: "الدلتا للتريكو (تجربة)", track: "own_factory", city: "mahalla-al-kubra",
    about: { en: "Knitting, dyeing and sewing under one roof. Hoodies and sweatshirts from 280 to 420 gsm.", ar: "التريكو والصباغة والخياطة في مكان واحد. هوديز وسويت شيرت من 280 إلى 420 جرامًا." },
    products: [
      { category: "hoodies", en: ["Heavyweight hoodie", "400 gsm cotton fleece, double-lined hood, ribbed cuffs."], ar: ["هودي ثقيل", "قطن مبطّن 400 جرام، كابيشو مزدوج، أساور ريب."], moq: 150, price: [420, 560], lead: [25, 35], options: [...all, "sizes"], colours: ["#3a3f4e", "#8b2f3a", "#c0b59f"] },
      { category: "hoodies", en: ["Zip hoodie", "320 gsm, metal zip, two pockets."], ar: ["هودي بسوستة", "320 جرام، سوستة معدن، جيبان."], moq: 200, price: [380, 460], lead: [25, 40], options: ["embroidery", "printing"], colours: ["#4d6a86"] },
      { category: "hoodies", ar: ["سويت شيرت قطن بدون كابيشو", "قطن 300 جرام بقصة واسعة."], moq: 250, price: [310, 370], lead: [20, 30], options: ["printing", "sizes"], colours: ["#7e8a6a"] },
      { category: "t-shirts", en: ["Oversized T-shirt", "220 gsm combed cotton, dropped shoulder."], ar: ["تيشيرت واسع", "قطن ممشّط 220 جرام، كتف منخفض."], moq: 300, price: [140, 180], lead: [14, 20], options: ["printing", "labels", "colours"], colours: ["#d3cbbd", "#3a3f4e"] },
    ],
  },
  {
    en: "Demo Alex Cotton", ar: "إسكندرية للقطن (تجربة)", track: "own_factory", city: "alexandria",
    about: { en: "T-shirts and polo shirts in Egyptian cotton, for small and medium orders." },
    products: [
      { category: "t-shirts", en: ["Organic cotton T-shirt", "180 gsm Egyptian cotton, regular fit."], ar: ["تيشيرت قطن عضوي", "قطن مصري 180 جرام، قصة عادية."], moq: 50, price: [3.4, 4.2], currency: "USD", lead: [7, 14], options: [...all, "packaging"], colours: ["#e0ddd2", "#6b7f6a", "#2c3550"] },
      { category: "t-shirts", en: ["Polo shirt", "Pique knit, three buttons, ribbed collar."], ar: ["تيشيرت بولو", "قماش بيكيه، ثلاثة أزرار، ياقة ريب."], moq: 100, price: [165, 210], lead: [14, 21], options: ["embroidery", "colours"], colours: ["#2f5e8a"] },
      { category: "t-shirts", en: ["Long-sleeve T-shirt", "200 gsm, ribbed cuffs."], moq: 100, price: [150, 175], lead: [10, 18], options: ["printing"], colours: ["#8f5b4a"] },
    ],
  },
  {
    en: "Demo Port Sourcing", ar: "بورت للتوريد (تجربة)", track: "without_factory", city: "port-said",
    about: { en: "We manage orders across three workshops and check every batch before it ships.", ar: "ندير الطلبات في ثلاث ورش ونراجع كل دفعة قبل التسليم." },
    products: [
      { category: "t-shirts", en: ["Promotional T-shirt", "150 gsm, for events and campaigns."], ar: ["تيشيرت دعاية", "150 جرام، للمناسبات والحملات."], moq: 1200, price: [85, 105], lead: [10, 20], options: ["printing", "packaging"], colours: ["#b5533c", "#dcdcdc"] },
      { category: "caps", en: ["Promotional cap", "Five-panel cotton cap, one-colour print."], ar: ["كاب دعاية", "كاب قطن من خمس قطع، طباعة بلون واحد."], moq: 1000, price: [48, 60], lead: [12, 20], options: ["printing"], colours: ["#c08a2d"] },
      { category: "hoodies", en: ["Work hoodie", "Hard-wearing polyester and cotton mix."], ar: ["هودي للعمل", "خليط متين من القطن والبوليستر."], moq: 500, lead: [30, 45], options: ["embroidery", "labels"] },
    ],
  },
  {
    en: "Demo Tenth Sportswear", ar: "العاشر للملابس الرياضية (تجربة)", track: "own_factory", city: "10th-of-ramadan",
    about: { ar: "ملابس رياضية للأندية والفرق، من التصميم إلى التسليم." },
    products: [
      { category: "t-shirts", en: ["Sports T-shirt", "Quick-dry polyester, flat seams."], ar: ["تيشيرت رياضي", "بوليستر سريع الجفاف وخياطة مسطحة."], moq: 80, price: [120, 160], lead: [12, 18], options: ["printing", "sizes", "colours"], colours: ["#1f7a6d", "#b03a4c"] },
      { category: "hoodies", en: ["Training hoodie", "Light fleece, slim fit."], ar: ["هودي تدريب", "قماش خفيف مبطّن وقصة ضيقة."], moq: 120, price: [9.5, 11.75], currency: "USD", lead: [20, 28], options: ["embroidery", "colours"], colours: ["#44506e"] },
      { category: "caps", en: ["Running cap", "Light, quick-dry fabric."], ar: ["كاب جري", "قماش خفيف سريع الجفاف."], moq: 200, price: [80, 98], lead: [14, 21], options: ["printing"], colours: ["#5c5f66"], status: "draft", review: "waiting" },
    ],
  },
];
