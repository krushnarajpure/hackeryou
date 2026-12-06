import { useState } from 'react'
import { ArrowDown, ArrowUpRight, Calculator, CircleAlert, Play, RotateCcw } from 'lucide-react'
import { Link } from 'react-router-dom'
import { WATER_CAMPER_ARTICLE } from '../data/waterCamperArticle'
import { calculateWaterCamperEconomics, WATER_CAMPER_DEFAULTS } from '../utils/waterCamperCalculator'
import './WaterCamperBusinessArticle.css'

const sections = [
  ['overview', 'उत्पादनाची ओळख'],
  ['business-models', 'व्यवसायाचे पर्याय'],
  ['design', 'डिझाइन व घटक'],
  ['materials', 'पॉलिमर निवड'],
  ['process', 'उत्पादन प्रक्रिया'],
  ['machinery', 'मशीनरी व सहाय्यक उपकरणे'],
  ['procurement', 'कच्चा माल व पुरवठादार'],
  ['investment', 'प्रारंभिक गुंतवणूक'],
  ['calculator', 'युनिट इकॉनॉमिक्स कॅल्क्युलेटर'],
  ['market', 'बाजार पडताळणी व विक्री'],
  ['quality', 'गुणवत्ता व अनुपालन'],
  ['schemes', 'योजना, प्रशिक्षण व संसाधने'],
  ['videos', 'व्हिडिओ मार्गदर्शन'],
  ['launch', 'टप्प्याटप्प्याचा प्रारंभ आराखडा'],
  ['faq', 'सामान्य प्रश्न'],
  ['sources', 'स्रोत व अधिकृत दुवे']
]

const capitalItems = [
  ['CAD / नमुना / feasibility', 25000, 150000],
  ['Injection moulding machine', 1200000, 3000000],
  ['Custom mould', 400000, 1200000],
  ['Auxiliaries / cooling', 200000, 500000],
  ['Compressor / electrical / installation', 150000, 400000],
  ['Testing / assembly / printing', 100000, 400000],
  ['Opening raw material / parts', 200000, 500000],
  ['Working capital / contingency', 300000, 800000]
]

const resources = [
  ['FSSAI — Food Safety and Standards Regulations', 'https://www.fssai.gov.in/cms/food-safety-and-standards-regulations.php'],
  ['CIPET — Central Institute of Petrochemicals Engineering & Technology', 'https://www.cipet.gov.in/'],
  ['PMEGP — अधिकृत KVIC पोर्टल', 'https://www.kviconline.gov.in/pmegpeportal/'],
  ['Maharashtra CMEGP — अधिकृत पोर्टल', 'https://maha-cmegp.gov.in/'],
  ['Udyam Registration — MSME', 'https://udyamregistration.gov.in/'],
  ['CGTMSE — Credit Guarantee Fund Trust', 'https://www.cgtmse.in/'],
  ['MIDC — Maharashtra Industrial Development Corporation', 'https://www.midcindia.org/'],
  ['MPCB — Maharashtra Pollution Control Board', 'https://www.mpcb.gov.in/']
]

const video = {
  id: 'TZh77e5_hf8',
  title: 'Water Camper Manufacturing Factory: Unbreakable Plastic Water Camper Wholesale Market in India',
  channel: 'Incredible Vlogs'
}

const money = (value) => Number.isFinite(value)
  ? value.toLocaleString('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 })
  : '—'

function InlineYouTubeVideo() {
  const [playing, setPlaying] = useState(false)

  return (
    <div className="water-camper-video">
      {playing ? (
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${video.id}?autoplay=1&rel=0`}
          title={video.title}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          referrerPolicy="strict-origin-when-cross-origin"
          loading="lazy"
          allowFullScreen
        />
      ) : (
        <button
          className="water-camper-video__preview"
          type="button"
          onClick={() => setPlaying(true)}
          aria-label={`हा YouTube व्हिडिओ याच पेजमध्ये चालू करा: ${video.title}`}
        >
          <img
            src={`https://i.ytimg.com/vi/${video.id}/hqdefault.jpg`}
            alt=""
            loading="lazy"
          />
          <span className="water-camper-video__play"><Play size={24} fill="currentColor" /> व्हिडिओ पाहा</span>
        </button>
      )}
      <div className="water-camper-video__caption">
        <strong>{video.title}</strong>
        <span>YouTube · {video.channel}</span>
      </div>
    </div>
  )
}

function UnitEconomicsCalculator() {
  const [inputs, setInputs] = useState(WATER_CAMPER_DEFAULTS)
  const result = calculateWaterCamperEconomics(inputs)
  const fields = [
    ['finishedWeightKg', 'तयार उत्पादनाचे वजन (kg)', '0.01'],
    ['polymerPricePerKg', 'पॉलिमरचा landed दर (₹/kg)', '0.01'],
    ['scrapFraction', 'स्क्रॅप fraction (उदा. 5% साठी 0.05)', '0.01'],
    ['accessoriesPerUnit', 'टॅप + झाकण + हँडल + gasket (₹/नग)', '0.01'],
    ['printingPackingPerUnit', 'प्रिंटिंग + पॅकिंग (₹/नग)', '0.01'],
    ['conversionPerUnit', 'वीज + मजुरी + conversion (₹/नग)', '0.01'],
    ['freightCommissionPerUnit', 'वाहतूक / कमिशन (₹/नग)', '0.01'],
    ['sellingPricePerUnit', 'निव्वळ विक्री किंमत, GST वगळून (₹/नग)', '0.01'],
    ['monthlyUnits', 'मागणीवर आधारित मासिक विक्री (नग)', '1'],
    ['monthlyFixedCosts', 'मासिक स्थिर खर्च (₹)', '1']
  ]
  const output = result.valid ? [
    ['प्रति नग मटेरियल खर्च', money(result.materialCost)],
    ['प्रति नग एकूण variable cost', money(result.variableCost)],
    ['प्रति नग contribution (GST वगळून)', money(result.contribution)],
    ['मासिक महसूल (GST वगळून)', money(result.monthlyRevenue)],
    ['मासिक contribution', money(result.monthlyContribution)],
    ['Operating surplus (व्याज/घसारा/करापूर्वी)', money(result.operatingSurplus)],
    ['Break-even विक्री (नग/महिना)', result.breakEvenUnits === null ? 'योगदान शून्य/ऋण असल्याने शक्य नाही' : result.breakEvenUnits.toLocaleString('en-IN')]
  ] : []

  return (
    <div className="water-camper-calculator">
      <div className="water-camper-calculator__intro">
        <span><Calculator size={19} /> संपादनयोग्य अंदाज</span>
        <button type="button" onClick={() => setInputs({ ...WATER_CAMPER_DEFAULTS })}><RotateCcw size={15} /> उदाहरण reset करा</button>
      </div>
      <p className="water-camper-calculator__notice">फक्त उदाहरणासाठी. प्रत्यक्ष वजन, supplier quotation, scrap आणि मागणीचा डेटा भरल्याशिवाय हा अंदाज वापरू नका.</p>
      <div className="water-camper-calculator__fields">
        {fields.map(([name, label, step]) => (
          <label key={name}>
            <span>{label}</span>
            <input
              type="number"
              min="0"
              step={step}
              value={inputs[name]}
              onChange={(event) => setInputs((current) => ({
                ...current,
                [name]: event.target.value === '' ? null : Number(event.target.value)
              }))}
            />
          </label>
        ))}
      </div>
      {!result.valid && <p className="water-camper-calculator__error" role="alert"><CircleAlert size={16} /> {result.error}</p>}
      <dl className="water-camper-calculator__results" aria-live="polite">
        {output.map(([label, value]) => (
          <div className={label.startsWith('Operating') ? 'is-highlight' : ''} key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <p className="water-camper-calculator__formula">सूत्र: मटेरियल खर्च = वजन × पॉलिमर दर ÷ (1 − scrap fraction); contribution = ex-GST विक्री किंमत − variable cost; break-even = स्थिर खर्च ÷ सकारात्मक contribution (पुढील पूर्ण नगापर्यंत).</p>
    </div>
  )
}

function Section({ id, title, children }) {
  return <section className="water-camper-section" id={id} aria-labelledby={`${id}-heading`}>
    <h2 id={`${id}-heading`}>{title}</h2>
    {children}
  </section>
}

export default function WaterCamperBusinessArticle() {
  return (
    <article className="water-camper-page">
      <div className="water-camper-hero">
        <div className="water-camper-container">
          <nav className="water-camper-breadcrumb" aria-label="Breadcrumb">
            <Link to="/">मुख्यपृष्ठ</Link><span aria-hidden="true">/</span>
            <Link to="/articles">लेख</Link><span aria-hidden="true">/</span>
            <span aria-current="page">Startup Story</span>
          </nav>
          <div className="water-camper-eyebrow"><span>STARTUP STORY</span><span>उत्पादन व्यवसाय मार्गदर्शक</span></div>
          <h1>{WATER_CAMPER_ARTICLE.title}</h1>
          <p className="water-camper-hero__intro">टॅप, हँडल आणि झाकण असलेल्या रिकाम्या २० लिटर प्लास्टिक वॉटर कॅम्परच्या व्यवसायासाठी व्यवहार्यतेपासून खर्चाच्या गणितापर्यंतचा मराठी मार्गदर्शक.</p>
          <div className="water-camper-byline">
            <span>लेखक: {WATER_CAMPER_ARTICLE.author}</span>
            <span>प्रकाशित: <time dateTime={WATER_CAMPER_ARTICLE.publishedAt}>६ डिसेंबर २०२६</time></span>
            <span>पुनरावलोकन: <time dateTime={WATER_CAMPER_ARTICLE.reviewedAt}>६ डिसेंबर २०२६</time></span>
          </div>
          <div className="water-camper-disclaimer"><CircleAlert size={18} /><p>हे प्राथमिक नियोजन मार्गदर्शन आहे; supplier quote, कायदेशीर सल्ला किंवा नफ्याची हमी नाही. सर्व आर्थिक आकडे indicative आहेत; गुंतवणुकीपूर्वी लिखित कोटेशन, प्रत्यक्ष मागणी व तज्ज्ञ पडताळणी घ्या.</p></div>
        </div>
      </div>

      <div className="water-camper-container water-camper-layout">
        <details className="water-camper-toc">
          <summary>या मार्गदर्शकातील विषय <ArrowDown size={16} /></summary>
          <nav aria-label="या लेखातील विभाग">
            {sections.map(([id, label]) => <a href={`#${id}`} key={id}>{label}</a>)}
          </nav>
        </details>
        <aside className="water-camper-sidebar" aria-label="लेखातील विभाग">
          <strong>या मार्गदर्शकात</strong>
          <nav>{sections.map(([id, label]) => <a href={`#${id}`} key={id}>{label}</a>)}</nav>
        </aside>

        <div className="water-camper-content">
          <Section id="overview" title="१. नेमका कोणता उत्पादन व्यवसाय?">
            <p>या लेखाचा विषय म्हणजे <strong>रिकामे, पुन्हा वापरता येणारे प्लास्टिक वॉटर कॅम्पर</strong>—ज्यामध्ये नळ (tap), झाकण, हँडल आणि आवश्यक gasket असतात. हे पॅकेज्ड पिण्याच्या पाण्याचे RO filling plant किंवा २० लिटर PET water jar नाही. त्यांचे उत्पादन, गुंतवणूक आणि परवाने स्वतंत्र आहेत.</p>
            <p>ग्राहकांकडून प्रत्यक्ष वापरातील आकार, टिकाऊपणा, गळती, रंग, stackability, झाकण/नळाची जुळवणी आणि अपेक्षित किंमत आधी समजून घ्या. एकाच मॉडेलसाठी पुरेसे ग्राहक आणि पुनर्खरेदीचे पुरावे नसताना मशीन क्षमतेवरून विक्रीचा अंदाज लावू नका.</p>
          </Section>

          <Section id="business-models" title="२. सुरुवातीचे तीन व्यवसाय पर्याय">
            <div className="water-camper-option-grid">
              <article><span>कमी भांडवल</span><h3>Assembly + branding</h3><p>तयार कॅम्पर आणि प्रमाणित accessories पुरवठादारांकडून घेऊन तपासणी, branding, packing व विक्री करा. मालकीचा mould/मशीन आधी विकत घ्यावा लागणार नाही; supplier quality व margin लेखी ठरवा.</p></article>
              <article><span>मध्यम पर्याय</span><h3>Contract manufacturing</h3><p>नमुना, डिझाइन व स्वीकार निकष ठरवून पात्र manufacturer कडून उत्पादन करून घ्या. Tooling, mould मालकी, बदल, reject, delivery व बौद्धिक संपदा करारात स्पष्ट करा.</p></article>
              <article><span>भांडवल-केंद्रित</span><h3>स्वतःचे injection moulding</h3><p>मशीन, mould, utilities, प्रशिक्षित ऑपरेटर, QA आणि पुरेसा working capital लागतो. ग्राहक मागणी आणि engineering feasibility सिद्ध झाल्यावरच या पर्यायाचा विचार करा.</p></article>
            </div>
          </Section>

          <Section id="design" title="३. उत्पादन रचना आणि इंजिनिअरिंग माहिती">
            <p>CAD / mould-maker कडे जाण्यापूर्वी खालील गोष्टींची requirement sheet तयार करा:</p>
            <ul>
              <li>मोजमापांसह 3D CAD, wall thickness आणि tolerance; भरलेले व रिकामे उत्पादनाचे वजन.</li>
              <li>20 L usable capacity ची व्याख्या, ergonomics, handle load, centre of gravity आणि stacking.</li>
              <li>Tap, lid, gasket यांचे thread/seal dimensions, सामग्री, vendor specification आणि बदलण्याची सोय.</li>
              <li>Drop, leak, load, temperature, cleaning, colour/finish, printing आणि labelling साठी ग्राहक-मान्य acceptance criteria.</li>
              <li>Mould layout, projected area, shot weight, cavity संख्या, cooling, cycle estimate, ejection आणि maintenance plan.</li>
            </ul>
            <p>फक्त “२० लिटर” क्षमतेवरून injection machine चे tonnage किंवा model निवडता येत नाही. CAD, sample आणि DFM तपासणीनंतर मशीनपुरवठादार व mould-maker यांनी लेखी sizing द्यावे.</p>
          </Section>

          <Section id="materials" title="४. पॉलिमर निवड: grade आणि food-contact तपासणी">
            <div className="water-camper-table-wrap"><table>
              <thead><tr><th>साहित्य कुटुंब</th><th>काय अभ्यासायचे</th><th>काय गृहीत धरू नये</th></tr></thead>
              <tbody>
                <tr><td>PP</td><td>Impact, stiffness, shrinkage, तापमान आणि processability साठी grade data.</td><td>प्रत्येक PP grade पाण्याच्या संपर्कासाठी आपोआप योग्य नसतो.</td></tr>
                <tr><td>PE / HDPE</td><td>Stiffness, stress cracking, impact, design व process यांचा ताळमेळ.</td><td>भांडे injection नेच बनते किंवा सर्व HDPE grades समान आहेत असे मानू नका.</td></tr>
                <tr><td>PET / PBT</td><td>Grade, moulding process, drying/conditioning आणि design feasibility.</td><td>पॅकेज्ड पाण्याच्या PET jar ची प्रक्रिया या camper शी सरळ समान नाही.</td></tr>
                <tr><td>PC</td><td>Grade, impact, chemical exposure, food-contact कागदपत्रे व एकूण खर्च.</td><td>फक्त पारदर्शकता किंवा toughness वरून सामग्री मंजूर होत नाही.</td></tr>
              </tbody>
            </table></div>
            <p>प्रत्येक candidate साठी TDS, SDS, lot traceability, additive/pigment घोषणा, लागू सध्याच्या FSSAI packaging requirements आणि food-contact conformity documentation मागा. आवश्यक चाचण्या accredited laboratory (NABL accreditation scope सहित) मार्फत पडताळा. कुठलाही polymer किंवा recycled content आपोआप सुरक्षित/अनुमत असल्याचा दावा करू नका.</p>
          </Section>

          <Section id="process" title="५. प्रक्रिया: नमुना आणि DFM नंतर ठरवा">
            <p>शरीर (body) व झाकणासाठी injection moulding, तर काही पर्यायी आकारांसाठी extrusion blow moulding किंवा इतर प्रक्रिया तांत्रिकदृष्ट्या तपासता येतात. योग्य प्रक्रिया उत्पादनाची geometry, wall profile, material grade, वजन, sealing, mould, अपेक्षित finish आणि एकूण खर्चावर अवलंबून असते.</p>
            <ol>
              <li>ग्राहकांची गरज व स्पर्धक नमुने नोंदवा; किमान एक design brief तयार करा.</li>
              <li>CAD, material shortlisting आणि DFM review करून prototype/sample तयार करा.</li>
              <li>गुणवत्ता चाचणी आणि लेखी ग्राहक मान्यतेनंतर mould व प्रक्रिया निश्चित करा.</li>
              <li>Trial run मधून cycle time, scrap, rejection आणि वास्तविक conversion cost मोजा.</li>
            </ol>
          </Section>

          <Section id="machinery" title="६. मशीनरी आणि सहाय्यक यंत्रणा">
            <ul>
              <li>प्रक्रियेनुसार योग्य injection moulding machine आणि custom mould.</li>
              <li>Dryer/dehumidifier, loader, mixer/doser आणि cooling chiller — निवडलेल्या polymer/process नुसार.</li>
              <li>Compressor, electrical panel, योग्य wiring, safety guards, ventilation आणि site utilities.</li>
              <li>Assembly jig/tools, tap/lid fitting station, leak-test setup, weighing आणि dimension-check साधने.</li>
              <li>Printing/branding, packing, material storage आणि maintenance spares.</li>
            </ul>
            <p>प्रत्येक पुरवठादाराकडून उपयोगक्षेत्र, नवीन/वापरलेली स्थिती, warranty, installation, power requirement, cycle assumptions, mould compatibility, service scope आणि लागू करांसहित लिखित quotation मागा. या सूचीवरून कोणतेही विशिष्ट machine tonnage सुचवलेले नाही.</p>
          </Section>

          <Section id="procurement" title="७. कच्चा माल आणि पुरवठादाराची पडताळणी">
            <p>Polymer आणि tap/lid/handle/gasket साठी किमान दोन-तीन तुलनात्मक लेखी quotations घ्या. Grade/brand, MOQ, landed price, GST, freight, lead time, lot certificate, return policy, sample आणि किंमत-वैधता नोंदवा. फक्त प्रति किलो किंमत न पाहता प्रत्यक्ष product yield, scrap, रंगद्रव्य, drying आणि reject खर्च मोजा.</p>
            <p>Supplier directory म्हणून अप्रमाणित company किंवा marketplace listings देत नाही. नाव सापडल्यास manufacturer आहे की marketplace listing, काय दस्तऐवज मिळतील आणि लेखी quotation कोण देत आहे हे स्वतंत्रपणे तपासा.</p>
          </Section>

          <Section id="investment" title="८. प्रारंभिक प्रकल्प खर्च — indicative, quotation नाही">
            <p>खालील श्रेणी दिलेल्या प्राथमिक DPR मधील नियोजन आकडे आहेत; बाजारभाव म्हणून पडताळलेले नाहीत. जागा/इमारत यात समाविष्ट नाही. स्थानिक लिखित कोटेशन आणि तांत्रिक तपशील मिळेपर्यंत यांना अंतिम project cost समजू नका.</p>
            <div className="water-camper-table-wrap"><table>
              <thead><tr><th>भांडवली घटक</th><th>कमी (₹)</th><th>जास्त (₹)</th><th>टिप</th></tr></thead>
              <tbody>
                {capitalItems.map(([label, low, high]) => <tr key={label}><td>{label}</td><td>{low.toLocaleString('en-IN')}</td><td>{high.toLocaleString('en-IN')}</td><td>प्राथमिक अंदाज; कोटेशन घ्या</td></tr>)}
                <tr className="water-camper-table-total"><th>एकूण (जमीन/इमारत वगळून)</th><th>₹25,75,000</th><th>₹69,50,000</th><th>Indicative only</th></tr>
              </tbody>
            </table></div>
            <p>जमीन/इमारत, GST/कर, financing interest, depreciation, pre-operative खर्च, working-capital cycle आणि contingency यांचा प्रत्यक्ष प्रकल्पात स्वतंत्र विचार करा. कमी–जास्त श्रेणी म्हणजे supplier quotation किंवा मंजूर कर्ज नाही.</p>
          </Section>

          <Section id="calculator" title="९. कॅम्पर युनिट इकॉनॉमिक्स कॅल्क्युलेटर">
            <p>दिलेल्या उदाहरणातील वजन 1.80 kg, पॉलिमर दर ₹120/kg, scrap fraction 0.05, accessories ₹55, printing/packing ₹15, conversion ₹35, freight/commission ₹10, विक्री किंमत ₹410, मासिक विक्री 1,000 नग आणि fixed cost ₹75,000 अशी गृहितके आहेत. मूल्ये संपादन करा.</p>
            <UnitEconomicsCalculator />
            <p>या उदाहरणात मटेरियल खर्च सुमारे ₹227.37/नग, variable cost ₹342.37/नग, contribution ₹67.63/नग आणि 1,000 नग विक्रीवरील अंदाजे operating surplus <strong>−₹7,368</strong> येतो. Break-even सुमारे 1,109 नग/महिना आहे. म्हणून या गृहितकांवर नफा गृहीत धरता येत नाही; विक्री किंमत, खरेदी खर्च, scrap आणि वास्तविक मागणी पडताळा.</p>
            <p>GST वगळून महसूल मोजला आहे. व्याज, EMI, depreciation, tax, owner salary, returns, bad debt, seasonality आणि capacity utilization calculator मध्ये समाविष्ट नाहीत. योगदान शून्य/ऋण असल्यास break-even संख्या उपलब्ध दाखवली जात नाही.</p>
          </Section>

          <Section id="market" title="१०. बाजार पडताळणी आणि विक्री मार्ग">
            <ul>
              <li>स्थानिक घरगुती वापर, कॅटरर्स, संस्था, distributors आणि retail दुकानदार यांची नमुना मुलाखत घ्या.</li>
              <li>खरेदी किंमत, आकार/रंग, टॅपची गुणवत्ता, तुटफूट, warranty expectation आणि मासिक reorder यावर लेखी/मोजता येणारा पुरावा मागा.</li>
              <li>नमुना घेणाऱ्यांची संख्या आणि प्रत्यक्ष purchase order वेगळे मोजा; आवडीला विक्री समजू नका.</li>
              <li>Distributor margin, freight, credit period, returns, packaging आणि GST नंतरचे net realization काढा.</li>
              <li>लहान batch / contract manufacturing ने विक्री तपासा; मागणी सिद्ध होण्याआधी उत्पादन क्षमता वाढवू नका.</li>
            </ul>
          </Section>

          <Section id="quality" title="११. गुणवत्ता, नोंदणी आणि अनुपालन">
            <p>प्रत्येक batch साठी वजन/माप, दृश्य दोष, tap sealing/leak, handle load, lid fit, drop किंवा ग्राहकाने मान्य केलेली चाचणी, printing adhesion आणि traceability तपासा. चाचणी पद्धत, नमुना संख्या, pass/fail मर्यादा आणि records ग्राहक व लागू मानकांशी ठरवा.</p>
            <p>रिकाम्या plastic article चे उत्पादन आणि packaged drinking water भरून विकणे वेगळे आहे. FSSAI परवाना, BIS लागूत्व, MPCB consent, GST, स्थानिक factory/trade नियम याबाबत एकच सार्वत्रिक दावा करू नका; उत्पादन, जागा आणि सद्य नियमांच्या आधारे संबंधित अधिकृत प्राधिकरण किंवा तज्ज्ञाकडून लागूत्व निश्चित करा.</p>
          </Section>

          <Section id="schemes" title="१२. योजना, प्रशिक्षण आणि औद्योगिक परिसर">
            <p>PMEGP/CMEGP किंवा इतर वित्तपुरवठा/हमी योजना पात्रता व सध्याच्या नियमांनुसार तपासा. Subsidy किंवा loan approval निश्चित असल्याचे गृहीत धरू नका. Udyam नोंदणी आणि CGTMSE बाबत त्यांच्या अधिकृत अटी व बँकेची प्रक्रिया वाचा.</p>
            <p>CIPET कडून उपलब्ध प्रशिक्षण/तांत्रिक सहाय्य तपासा. जागा निवडताना MIDC किंवा स्थानिक औद्योगिक क्षेत्रातील zoning, वीज, पाणी, fire safety, logistics आणि MPCB consent applicability आधी पडताळा.</p>
            <ul className="water-camper-resource-list">{resources.map(([label, url]) => <li key={url}><a href={url} target="_blank" rel="noopener noreferrer">{label} <ArrowUpRight size={14} /></a></li>)}</ul>
          </Section>

          <Section id="videos" title="१३. व्हिडिओ मार्गदर्शन — साइटवरच प्ले करा">
            <p>खालील तृतीय-पक्ष व्हिडिओमध्ये वॉटर कॅम्पर उत्पादन/कारखान्याचा आढावा आहे. तो supplier audit किंवा प्रमाणित प्रक्रिया/क्षमता पुरावा नाही; व्हिडिओतील दावे प्रत्यक्ष पडताळा. Play दाबल्यावर व्हिडिओ याच पेजमध्ये उघडेल.</p>
            <InlineYouTubeVideo />
            <p className="water-camper-small-note">व्हिडिओ स्रोत: YouTube, {video.channel}. YouTube वर स्वतंत्रपणे उघडा: <a href={`https://www.youtube.com/watch?v=${video.id}`} target="_blank" rel="noopener noreferrer">मूळ व्हिडिओ पाहा</a>.</p>
          </Section>

          <Section id="launch" title="१४. सुरुवात करण्यासाठी ८ टप्पे">
            <ol>
              <li>कॅम्परचे target customer, आकार, वापर आणि विक्री क्षेत्र निश्चित करा.</li>
              <li>ग्राहक मुलाखती, sample feedback आणि प्रत्यक्ष किंमत नोंदवा.</li>
              <li>Assembly, contract manufacturing आणि स्वतःचे उत्पादन यांचे तुलनात्मक cash-flow बनवा.</li>
              <li>CAD/specification, polymer grade आणि food-contact कागदपत्रे पडताळा.</li>
              <li>DFM, prototype, mould plan व मशीन sizing लिखित स्वरूपात मंजूर करा.</li>
              <li>तीन supplier quotations आणि तपशीलवार project cost मिळवा.</li>
              <li>QA plan, आवश्यक registrations/consents आणि site utilities निश्चित करा.</li>
              <li>Trial batch, actual scrap/cycle/cost measurement आणि paid-order validation नंतरच विस्तार करा.</li>
            </ol>
          </Section>

          <Section id="faq" title="१५. सामान्य प्रश्न">
            <div className="water-camper-faq">
              {WATER_CAMPER_ARTICLE.faqs.map(({ question, answer }) => (
                <details key={question}><summary>{question}</summary><p>{answer}</p></details>
              ))}
            </div>
          </Section>

          <Section id="sources" title="१६. स्रोत, अंतर्गत दुवे आणि मर्यादा">
            <ul className="water-camper-resource-list">{resources.map(([label, url]) => <li key={url}><a href={url} target="_blank" rel="noopener noreferrer">{label} <ArrowUpRight size={14} /></a></li>)}</ul>
            <p>अधिक उद्योजकता लेखांसाठी <Link to="/articles">सर्व लेख पाहा</Link> आणि प्रत्यक्ष उद्योजकांच्या कथांसाठी <Link to="/stories">यशोगाथा विभाग</Link> पहा. हा लेख अभ्यास/प्राथमिक अंदाजासाठी आहे; अधिकृत नियम, scheme eligibility, supplier, machinery price किंवा अपेक्षित नफा यांची हमी देत नाही.</p>
          </Section>
          <footer className="water-camper-article-footer">शेवटचे संपादकीय पुनरावलोकन: ६ डिसेंबर २०२६ · EXPRESS उद्योजक</footer>
        </div>
      </div>
    </article>
  )
}
