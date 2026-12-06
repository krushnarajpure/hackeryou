export const WATER_CAMPER_ARTICLE = {
  slug: '20-litre-water-camper-manufacturing',
  path: '/business/20-litre-water-camper-manufacturing',
  title: '२० लिटर प्लास्टिक वॉटर कॅम्पर उत्पादन व्यवसाय: मशीनरी, गुंतवणूक आणि युनिट इकॉनॉमिक्स',
  description: 'टॅप, हँडल आणि झाकण असलेल्या २० लिटर प्लास्टिक वॉटर कॅम्परच्या उत्पादन व्यवसायासाठी बाजार पडताळणी, मटेरियल, प्रक्रिया, मशीनरी, अंदाजे गुंतवणूक आणि संपादनयोग्य युनिट इकॉनॉमिक्स कॅल्क्युलेटर.',
  category: 'Startup Story · उत्पादन व्यवसाय मार्गदर्शक',
  publishedAt: '2026-12-06',
  reviewedAt: '2026-12-06',
  author: 'EXPRESS उद्योजक संपादकीय टीम',
  faqs: [
    {
      question: '२० लिटर कॅम्परसाठी कोणती मशीन किंवा किती टनेजची मशीन लागते?',
      answer: 'फक्त २० लिटर क्षमतेवरून मशीन टनेज ठरवता येत नाही. उत्पादनाचे वजन, projected area, mould dimensions, shot weight, polymer grade, cycle time आणि cooling data यांचे DFM व mould-maker कडून मूल्यांकन आवश्यक आहे.'
    },
    {
      question: 'हा व्यवसाय सुरू करण्यासाठी एकूण किती भांडवल लागेल?',
      answer: 'या लेखातील प्रारंभिक DPR उदाहरणात ₹२५.७५ लाख ते ₹६९.५० लाख अशी indicative मर्यादा आहे. ही supplier quotation नाही; साइट, mould design, मशीन, कर, working capital आणि प्रत्यक्ष लिखित कोटेशननुसार रक्कम बदलू शकते.'
    },
    {
      question: 'कॅम्परसाठी कोणते प्लास्टिक food-contact सुरक्षित आहे?',
      answer: 'कोणताही polymer आपोआप food-contact सुरक्षित मानू नये. नेमका grade, additives, रंगद्रव्ये, लागू असलेले सध्याचे FSSAI packaging नियम आणि आवश्यक NABL-accredited conformity अहवाल तपासूनच निवड करावी.'
    },
    {
      question: 'प्लास्टिक कॅम्पर बनवण्यासाठी FSSAI परवाना आवश्यक आहे का?',
      answer: 'रिकामे प्लास्टिक भांडे तयार करणे आणि पॅकेज्ड पिण्याचे पाणी भरून/पॅक करून विकणे हे वेगळे व्यवसाय आहेत. लागू परवाना व नियम व्यवसायाची अचूक व्याप्ती आणि सध्याच्या नियमांनुसार अधिकृतरीत्या तपासा.'
    },
    {
      question: 'PMEGP किंवा CMEGP अनुदान निश्चित मिळते का?',
      answer: 'नाही. पात्रता, प्रकल्पप्रकार, अर्जाची वेळ आणि सध्याच्या शासन नियमांवर लाभ अवलंबून असतो. अधिकृत पोर्टल/जिल्हा कार्यालयाकडून पडताळणी होईपर्यंत कोणतेही अनुदान निश्चित उत्पन्न किंवा भांडवल समजू नका.'
    }
  ]
}

export function createWaterCamperStructuredData(siteUrl) {
  const canonicalUrl = `${siteUrl}${WATER_CAMPER_ARTICLE.path}`
  const article = {
    '@type': 'Article',
    headline: WATER_CAMPER_ARTICLE.title,
    description: WATER_CAMPER_ARTICLE.description,
    datePublished: `${WATER_CAMPER_ARTICLE.publishedAt}T00:00:00+05:30`,
    dateModified: `${WATER_CAMPER_ARTICLE.reviewedAt}T00:00:00+05:30`,
    author: { '@type': 'Organization', name: WATER_CAMPER_ARTICLE.author },
    publisher: { '@type': 'Organization', name: 'EXPRESS उद्योजक', url: `${siteUrl}/` },
    inLanguage: 'mr',
    mainEntityOfPage: canonicalUrl,
    articleSection: 'Startup Story'
  }
  const faq = {
    '@type': 'FAQPage',
    mainEntity: WATER_CAMPER_ARTICLE.faqs.map(({ question, answer }) => ({
      '@type': 'Question',
      name: question,
      acceptedAnswer: { '@type': 'Answer', text: answer }
    }))
  }

  return {
    article,
    faq,
    breadcrumb: {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'मुख्यपृष्ठ', item: `${siteUrl}/` },
        { '@type': 'ListItem', position: 2, name: 'लेख', item: `${siteUrl}/articles` },
        { '@type': 'ListItem', position: 3, name: 'Startup Story', item: canonicalUrl }
      ]
    }
  }
}
