
import type {
  RitualStep,
  RitualContent,
  CallingContent,
  ObjectContent,
  RealmContent,
  EncounterCatalog,
  RealmContext,
} from './types'


// THEIA — The Seven Thresholds

export const ritualTitle =
  'Varoluşun Yedi Eşiği'

export const ritualIntroduction = {
  title: 'Varoluşun Yedi Eşiği',

  subtitle: 'Kendine doğru bir yolculuk',

  description:
    'THEIA’da kimlik sana verilmez. Onu karşılaşmaların, seçimlerin ve dönüşümlerin içinde keşfedersin. Önünde yedi eşik var. Hiçbirinin tek bir doğru cevabı yok. Yolculuğun sonunda karşılaşacağın şey bir hüküm değil, bir aynadır.',

  invitation:
    'Olman gerekeni değil, içinde yankılananı seç.',
}


// Threshold introductions.

export const ritualThresholds: Record<
  RitualStep,
  RitualContent
> = {
  calling: {
    title: 'I — Çağrı',
    description:
      'Henüz hiçbir yol çizilmemişken dört farklı çağrı duyuyorsun. Hangisine doğru yönelmek istersin?',
  },

  objects: {
    title: 'II — Kadim Nesneler',
    description:
      'Kadim bir mabedin içinde on iki nesne seni bekliyor. Biri bugün taşıdığın özü, diğeri yolculuğunda yanında bulunmasını istediğin gücü simgeleyecek.',
  },

  realms: {
    title: 'III — Yedi Diyar',
    description:
      'Varoluşun yedi unsuru, yedi farklı diyar olarak önünde beliriyor. Onlarla kuracağın bağın biçimini sen belirleyeceksin.',
  },

  encounters: {
    title: 'IV — Panteon',
    description:
      'Yolculuğunda altı karşılaşma seni bekliyor. Her karşılaşmada dünyanın bir parçasına nasıl dokunacağını seç.',
  },

  paths: {
    title: 'V — Yolların Ayrımı',
    description:
      'Bazı yollar birbirine karşıt görünür, fakat aynı varoluşun farklı yüzleridir. Her eksende bugün kendini nerede bulduğunu keşfet.',
  },

  reflection: {
    title: 'VI — Ayna',
    description:
      'Yolculuğunun yankıları şimdi karşında. Gördüklerin değişmez bir hakikat değil, seçimlerinin oluşturduğu bir yansımadır.',
  },

  sealing: {
    title: 'VII — Mühürleme',
    description:
      'Keşfettiğin kimliğin hangi parçalarını benimseyeceğine karar ver. Yalnızca bilinçli olarak onayladığın seçimler Kimlik Atlası’na işlenecek.',
  },
}


// I — Calling

export const ritualCallings:
  readonly CallingContent[] = [

  {
    family: 'idrak',
    title: 'Bilinmeyenin Sesi',
    description:
      'Görünür dünyanın ardında henüz kavranmamış bir anlam var. Onu araştırmak, sezmek ve keşfetmek için çağrılıyorsun.',
  },

  {
    family: 'irade',
    title: 'Kendi Yolunun Ateşi',
    description:
      'Dünya biçimlenmeyi bekliyor. Kararlarınla yön vermek, sınırlarla karşılaşmak ve kendi yolunu açmak için çağrılıyorsun.',
  },

  {
    family: 'bag',
    title: 'Birlikte Atan Kalpler',
    description:
      'Hiçbir varoluş bütünüyle yalnız değil. Bağ kurmak, yaşatmak ve değer verdiğin şeylerin yanında durmak için çağrılıyorsun.',
  },

  {
    family: 'yaratim',
    title: 'Henüz Var Olmayan',
    description:
      'Dünya tamamlanmış bir eser değil. Hayal etmek, dönüştürmek ve daha önce var olmayanı ortaya çıkarmak için çağrılıyorsun.',
  },
]


// II — Ancient Objects

export const ritualObjectPrompts = [
  {
    title: 'Özünün Nesnesi',
    description:
      'Bu nesnelerden hangisi bugün taşıdığın varoluşu simgeliyor?',
  },
  {
    title: 'Yolculuğunun Nesnesi',
    description:
      'Bilinmeyene doğru yürürken hangi nesneyi yanında taşımak istersin?',
  },
] as const


export const ritualObjects:
  readonly ObjectContent[] = [

  {
    id: 'ancient-lantern',
    title: 'Kadim Fener',
    description:
      'Karanlığın içinde görünmeyeni ortaya çıkaran küçük ve kararlı bir ışık.',
  },

  {
    id: 'bronze-sword',
    title: 'Bronz Kılıç',
    description:
      'Kararların ağırlığını ve gerektiğinde harekete geçmenin sorumluluğunu taşıyan bir kılıç.',
  },

  {
    id: 'silver-mirror',
    title: 'Gümüş Ayna',
    description:
      'Yalnızca yüzünü değil, bakmaya cesaret ettiğin diğer yüzlerini de yansıtan bir ayna.',
  },

  {
    id: 'sacred-chalice',
    title: 'Kutsal Kadeh',
    description:
      'Paylaşılan sevinçlerin, karşılaşmaların ve kabulün izlerini taşıyan bir kadeh.',
  },

  {
    id: 'theatre-mask',
    title: 'Tiyatro Maskesi',
    description:
      'Tek bir yüzün ardında saklanan sayısız varoluş biçimini hatırlatan bir maske.',
  },

  {
    id: 'threshold-key',
    title: 'Eşik Anahtarı',
    description:
      'Henüz açılmamış kapıların ve bilinmeyen ihtimallerin anahtarı.',
  },

  {
    id: 'ancient-staff',
    title: 'Kadim Asa',
    description:
      'Yön vermenin, yol göstermenin ve taşınan sorumluluğun simgesi.',
  },

  {
    id: 'sculptor-chisel',
    title: 'Heykeltıraş Keskisi',
    description:
      'Biçimsiz maddenin içindeki ihtimali görünür kılan bir zanaatkâr aleti.',
  },

  {
    id: 'healing-bowl',
    title: 'Şifa Kâsesi',
    description:
      'Onarımın, sabrın ve yeniden filizlenen yaşamın izlerini taşıyan bir kâse.',
  },

  {
    id: 'broken-chain',
    title: 'Kırılmış Zincir',
    description:
      'Geçmişten gelen sınırların yeniden sorgulanabileceğini hatırlatan bir zincir.',
  },

  {
    id: 'bronze-shield',
    title: 'Bronz Kalkan',
    description:
      'Korunmaya değer olanın yanında durmayı ve sınırlarını bilmeyi simgeleyen bir kalkan.',
  },

  {
    id: 'alchemy-orb',
    title: 'Simya Küresi',
    description:
      'Birbirinden farklı özlerin yeni bir biçimde buluşabileceğini gösteren gizemli bir küre.',
  },
]


// III — Seven Realms

export const ritualRealmPrompts: Record<
  RealmContext,
  RitualContent
> = {
  yasamak: {
    title: 'Yaşamak',
    description:
      'Bir diyarda uzun yıllar yaşayacak olsaydın hangisini seçerdin?',
  },

  yaratmak: {
    title: 'Yaratmak',
    description:
      'Bir eser, düşünce veya yeni yaşam biçimi ortaya koymak için hangi diyara giderdin?',
  },

  yenidenKesfetmek: {
    title: 'Yeniden Keşfetmek',
    description:
      'Kendine yeniden bakmak ve henüz tanımadığın yönlerinle karşılaşmak için hangi diyara çekilirdin?',
  },
}


export const ritualRealms:
  readonly RealmContent[] = [

  {
    id: 'gaia',
    title: 'Kadim Koru',
    description:
      'Kökleri yüzyılların hafızasını taşıyan ağaçlar, verimli topraklar ve yaşamın ağır fakat sürekli ritmi.',
  },

  {
    id: 'hydor',
    title: 'Sonsuz Kıyı',
    description:
      'Dalgaların biçimlendirdiği kıyılar, berrak sular ve değişimin içinde kendi ritmini bulan yaşam.',
  },

  {
    id: 'aer',
    title: 'Rüzgârın Zirvesi',
    description:
      'Açık ufuklar, yüksek geçitler ve hiçbir düşüncenin tek bir yerde kalmak zorunda olmadığı bir diyar.',
  },

  {
    id: 'pyr',
    title: 'Kor Diyarı',
    description:
      'Volkanik dağların, sıcak taşların ve maddenin yeni biçimlere dönüştüğü ateşli bir dünya.',
  },

  {
    id: 'phos',
    title: 'Şafak Vadisi',
    description:
      'Işığın taşlara, yapılara ve canlılara dokunduğu; biçimlerin bütün ayrıntılarıyla ortaya çıktığı bir vadi.',
  },

  {
    id: 'skia',
    title: 'Gece Bahçesi',
    description:
      'Ay ışığı altında açan çiçekler, sessiz geçitler ve yalnızca dikkatle bakıldığında fark edilen ayrıntılar.',
  },

  {
    id: 'aither',
    title: 'Yıldızlar Mabedi',
    description:
      'Yeryüzü ile gökyüzünün birbirine dokunduğu, farklı varoluşların ortak bir ufukta buluştuğu bir mabet.',
  },
]


// IV — Pantheon

export const ritualEncounters: EncounterCatalog = {

  'forgotten-temple': {
    id: 'forgotten-temple',

    title: 'Unutulmuş Mabet',

    description:
      'Uzak bir adada, yüzyıllardır terk edilmiş bir mabet keşfediyorsun. Duvarlarında anlaşılmamış yazılar, kapalı geçitler ve zamana direnmiş eserler var. İlk olarak ne yaparsın?',

    choices: [
      {
        id: 'decipher',
        title: 'Yazıları çözümlemek',
        description:
          'Mabedin ardındaki düşünceyi ve unutulmuş bilgiyi anlamaya çalışırım.',
      },
      {
        id: 'explore',
        title: 'Bilinmeyen geçitlere yönelmek',
        description:
          'Henüz kimsenin ulaşmadığı bölümleri keşfetmek isterim.',
      },
      {
        id: 'protect',
        title: 'Mabedi korumak',
        description:
          'Yapının ve içinde bulunan eserlerin geleceğe ulaşmasını sağlamak isterim.',
      },
      {
        id: 'recreate',
        title: 'Mabede yeni bir yaşam vermek',
        description:
          'Eski anlamlarıyla bugünün ihtiyaçlarını birleştiren yeni bir mekân yaratırım.',
      },
    ],
  },


  'crownless-kingdom': {
    id: 'crownless-kingdom',

    title: 'Taçsız Krallık',

    description:
      'Bir şehir, uzun süredir kendisini yöneten düzenin sona ermesiyle yeni bir döneme giriyor. Halkın farklı beklentileri var. Bu dönüşümde hangi sorumluluğu üstlenirsin?',

    choices: [
      {
        id: 'govern',
        title: 'Yeni düzeni kurmak',
        description:
          'Ortak yaşamın sürdürülebileceği ilkeler ve kurumlar oluştururum.',
      },
      {
        id: 'liberate',
        title: 'Yeni özgürlük alanları açmak',
        description:
          'İnsanların farklı yaşam biçimlerini deneyebileceği alanlar yaratırım.',
      },
      {
        id: 'defend',
        title: 'Şehrin güvenliğini sağlamak',
        description:
          'Geçiş döneminde şehrin dayanıklılığı ve güvenliği için çalışırım.',
      },
      {
        id: 'unite',
        title: 'İnsanları bir araya getirmek',
        description:
          'Farklı toplulukların birbirini duymasını ve ortak bağlar kurmasını sağlarım.',
      },
    ],
  },


  'broken-statue': {
    id: 'broken-statue',

    title: 'Kırılmış Heykel',

    description:
      'Bir zamanlar büyük anlam taşıyan bir heykelin parçaları önünde duruyor. Heykelin geçmişi biliniyor, fakat gelecekte neye dönüşeceği belirsiz. Ona nasıl yaklaşırsın?',

    choices: [
      {
        id: 'restore',
        title: 'Eski biçimini onarmak',
        description:
          'Parçaları özenle birleştirerek taşıdığı eski anlamı yeniden yaşatırım.',
      },
      {
        id: 'transform',
        title: 'Parçaları dönüştürmek',
        description:
          'Eski parçaları farklı bir bütünün içinde yeniden anlamlandırırım.',
      },
      {
        id: 'interpret',
        title: 'Kırılmış hâlini anlamak',
        description:
          'Eksikliklerinin ve geçmişinin bugün ne ifade ettiğini araştırırım.',
      },
      {
        id: 'sculpt',
        title: 'Yeni bir heykel yaratmak',
        description:
          'Karşılaşmamızdan ilham alarak özgün bir eser ortaya koyarım.',
      },
    ],
  },


  'festival-of-masks': {
    id: 'festival-of-masks',

    title: 'Maskeler Şenliği',

    description:
      'Bir gece boyunca herkesin farklı bir kimliğe bürünebildiği büyük bir şenliğe davetlisin. Müzik, oyunlar ve anlatılar şehrin sokaklarını dolduruyor. Geceyi nasıl geçirirsin?',

    choices: [
      {
        id: 'entertain',
        title: 'Şenliğin oyunlarına katılmak',
        description:
          'Doğaçlama, mizah ve performansla gecenin coşkusuna katkıda bulunurum.',
      },
      {
        id: 'connect',
        title: 'Yeni bağlar kurmak',
        description:
          'Karşılaştığım insanlarla hikâyeler ve deneyimler paylaşırım.',
      },
      {
        id: 'discover',
        title: 'Farklı kimlikleri keşfetmek',
        description:
          'Alışık olmadığım roller ve karşılaşmalar içinde kendimi araştırırım.',
      },
      {
        id: 'reinterpret',
        title: 'Şenliğe yeni bir gelenek katmak',
        description:
          'Mevcut ritüelleri farklı bir bakışla yorumlayarak yeni bir deneyim öneririm.',
      },
    ],
  },


  'silent-oracle': {
    id: 'silent-oracle',

    title: 'Sessiz Kâhin',

    description:
      'Bir kâhin sana cevap vermek yerine birbirinden farklı üç sembol gösteriyor. Bu sembollerin anlamını kendin keşfetmelisin. Nasıl ilerlersin?',

    choices: [
      {
        id: 'research',
        title: 'Bilginin izini sürmek',
        description:
          'Sembollerin kökenlerini, tarihini ve aralarındaki ilişkileri araştırırım.',
      },
      {
        id: 'intuit',
        title: 'İçimdeki yankıyı dinlemek',
        description:
          'Sembollerin bende uyandırdığı duygulara ve sezgilere dikkat ederim.',
      },
      {
        id: 'synthesize',
        title: 'Yeni bir anlam oluşturmak',
        description:
          'Farklı sembolleri bir araya getirerek kendi yorumumu oluştururum.',
      },
      {
        id: 'question',
        title: 'Sorunun kendisini sorgulamak',
        description:
          'Sembollerin neden tek bir anlamı olması gerektiğini düşünürüm.',
      },
    ],
  },


  'last-bridge': {
    id: 'last-bridge',

    title: 'Son Köprü',

    description:
      'Bir fırtınanın ardından iki yerleşimi birbirine bağlayan köprü zarar görmüş. İnsanlar geçişi yeniden mümkün kılmak için toplanıyor. Sen hangi görevi üstlenirsin?',

    choices: [
      {
        id: 'protect',
        title: 'Geçişi güvenli kılmak',
        description:
          'Çalışanların ve köprüden geçmesi gereken insanların güvenliğini sağlarım.',
      },
      {
        id: 'labor',
        title: 'Onarımda çalışmak',
        description:
          'Fiziksel emeğimi ve kararlılığımı köprünün yeniden kurulmasına veririm.',
      },
      {
        id: 'organize',
        title: 'Çalışmaları düzenlemek',
        description:
          'Kaynakları, görevleri ve insanların farklı becerilerini koordine ederim.',
      },
      {
        id: 'heal',
        title: 'İnsanların ihtiyaçlarıyla ilgilenmek',
        description:
          'Yorgun, yaralı veya desteğe ihtiyaç duyan insanların yanında olurum.',
      },
    ],
  },
}


export const ritualEncounterOrder = [
  'forgotten-temple',
  'crownless-kingdom',
  'broken-statue',
  'festival-of-masks',
  'silent-oracle',
  'last-bridge',
] as const


// V — Paths

export const ritualPathContent = [

  {
    axis: 'insight',
    title: 'İdrakin İki Mabedi',
    description:
      'Dünyayı anlamak için hangi kaynağa daha çok yönelirsin?',
    first: 'Bilginin Mabedi',
    firstDescription:
      'Gözlem, araştırma ve akıl yürütme.',
    second: 'Sezginin Mabedi',
    secondDescription:
      'İçsel kavrayış, sezgi ve sembolik anlam.',
  },

  {
    axis: 'sovereignty',
    title: 'Egemenliğin İki Yolu',
    description:
      'Kendi varoluş alanını hangi ilkeyle biçimlendirmeye daha yakınsın?',
    first: 'Kurulmuş Yol',
    firstDescription:
      'İlkeler, yapı ve sürdürülebilir düzen.',
    second: 'Açık Ufuk',
    secondDescription:
      'Özgürlük, esneklik ve yeni ihtimaller.',
  },

  {
    axis: 'belonging',
    title: 'Aidiyetin İki Ocağı',
    description:
      'Kimliğinin gelişmesi için hangi alana daha fazla ihtiyaç duyarsın?',
    first: 'Kendi Mabedin',
    firstDescription:
      'Bağımsızlık ve kendine ait bir alan.',
    second: 'Ortak Ocak',
    secondDescription:
      'Birliktelik ve paylaşılan deneyimler.',
  },

  {
    axis: 'continuity',
    title: 'Sürekliliğin İki Biçimi',
    description:
      'Zamanın içinden gelen değerlerle nasıl bir ilişki kurarsın?',
    first: 'Kadim Miras',
    firstDescription:
      'Değerli olanı korumak ve yaşatmak.',
    second: 'Yeni Biçim',
    secondDescription:
      'Mevcut olanı dönüştürmek ve yenilemek.',
  },

  {
    axis: 'volition',
    title: 'İradenin İki Eşiği',
    description:
      'Bir ihtimalle karşılaştığında hangi yönelime daha yakın hissedersin?',
    first: 'Sessiz Eşik',
    firstDescription:
      'Düşünmek, değerlendirmek ve anlamlandırmak.',
    second: 'İlk Adım',
    secondDescription:
      'Deneyimlemek, harekete geçmek ve uygulamak.',
  },

  {
    axis: 'manifestation',
    title: 'Tezahürün İki Alanı',
    description:
      'İç dünyanı dışarıya hangi biçimde yansıtmaya daha yakınsın?',
    first: 'Açık Sahne',
    firstDescription:
      'Kendini görünür kılmak ve ifade etmek.',
    second: 'Saklı Bahçe',
    secondDescription:
      'Kendine ait, mahrem bir ifade alanı.',
  },

  {
    axis: 'truth',
    title: 'Hakikatin İki Ufku',
    description:
      'Varoluşun anlamını araştırırken hangi boyuta daha çok yönelirsin?',
    first: 'Yeryüzünün Hakikati',
    firstDescription:
      'Maddi dünya ve duyusal deneyim.',
    second: 'Göğün Hakikati',
    secondDescription:
      'Maddi deneyimin ötesindeki anlamlar.',
  },

] as const


// VI — Reflection

export const ritualReflectionContent = {
  title: 'Aynada Beliren',

  description:
    'Bu yansıma, yolculuğunda yaptığın seçimlerden doğdu. Seni tanımlamak zorunda değil. Sana yakın gelen yönleri benimseyebilir, farklı yönleri seçebilir veya bazı alanları henüz keşfedilmemiş bırakabilirsin.',

  archetypes:
    'Arketipler, varoluşunun farklı ifade biçimleridir.',

  elements:
    'Kozmik unsurlar, dünya ile kurduğun farklı bağları simgeler.',

  compass:
    'Varoluşsal pusula, birbirinden bağımsız yedi yönelimi gösterir.',
}


// VII — Sealing

export const ritualSealingContent = {
  title: 'Kimliğinin Egemenliği',

  description:
    'Kimliğin üzerinde son söz sana aittir. Bu yolculuktan Atlas’ına taşımak istediğin alanları bilinçli olarak seç.',

  privacy:
    'Bir kimlik bileşenini benimsemek, onu başkalarıyla paylaşmayı kabul etmek anlamına gelmez.',

  confirmation:
    'Seçtiğim kimlik bileşenlerini kendi irademle onaylıyorum.',

  completion:
    'Yedi eşiği geçtin. Fakat yolculuğun sona ermedi. Kimliğin, yaşayacağın karşılaşmalarla gelişmeye devam edebilir.',
}
