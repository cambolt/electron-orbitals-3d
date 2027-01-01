(function (lab) {
  'use strict';
  // Each lesson contains five prompts followed by a transfer question, key, distractor and rationale.
  const lessons = {
    iron: ["失去一个电子，铁离子会怎样变？","先预测 Fe²⁺ 变为 Fe³⁺ 时，3d 电子数和未成对电子数如何变化。","拖动氧化还原滑杆，比较两端的电子排布。再打开硫氰酸根检验，观察颜色。","高自旋示意中，Fe²⁺ 为 3d⁶，有 4 个未成对电子。Fe³⁺ 为 3d⁵，有 5 个。","氧化使 Fe²⁺ 失去一个电子。Fe³⁺ 与硫氰酸根形成有色配合物，可用于检验。","半充满有一定稳定性。实际氧化还原方向还与介质、浓度和配体有关。","1 mol Fe³⁺ 还原成 Fe²⁺，需要多少电子？","1 mol","2 mol","每个铁离子的氧化数降低 1，得到一个电子。"],
    copper: ["配体变了，铜溶液为什么变色？","铜仍为 +2 价，先预测水与氨作配体时吸收带是否相同。","移动氨水滑杆，辨认沉淀出现和溶解的阶段。比较两端的吸收波长。","水合铜离子的吸收带约在 800 nm，铜氨配离子约在 600 nm。","配位环境改变 d 轨道分裂。吸收光子的能量越高，对应的波长越短。","溶液颜色取决于整个吸收带。中段有沉淀和多种物种，插值只作比较。","由 800 nm 移向 600 nm，光子能量如何变化？","增大","减小","由 E = hc/λ，光子能量约增至原来的 4/3。"],
    NO2: ["NO₂ 遇水时，氮能同时升价和降价吗？","先根据氧的常见氧化数推断 NO₂ 中氮的氧化数。","观察 NO₂ 的折线形结构，比较 NO 和硝酸根，再用下方跳转查看歧化。","氮在 NO₂、NO 和硝酸根中分别为 +4、+2 和 +5 价。","两个 +4 价氮各失去一个电子，一个 +4 价氮得到两个电子，电子得失守恒。","氧化数是形式记账量，不能用球上颜色推断真实电荷。","按 3NO₂ + H₂O → 2HNO₃ + NO，3 mol NO₂ 反应转移几摩尔电子？","2 mol","3 mol","生成 1 mol NO 时，氮的氧化数从 +4 降至 +2。"],
    atomic: ["怎样从轨道图中找到节面？","比较球形和双瓣轨道，猜一猜哪里最不可能找到电子。","选 n = 3，依次切换 s、p、d。勾选节面几何，拖动舞台旋转。","对照径向分布和节点数。3s、3p、3d 的径向节点依次为 2、1、0。","在类氢原子模型中，角向节点数为 l，径向节点数为 n − l − 1。","蓝橙表示实波函数的正负相位。概率密度 |ψ|² 始终非负。","4p 轨道有几个径向节点？","2 个","3 个","4 − 1 − 1 = 2。它还有一个角向节点。"],
    hybrid: ["四个等价的成键方向如何排布？","先预测 sp³ 的四个方向能否都在一个平面。","切换 sp、sp² 和 sp³，用滑杆观察方向变化，旋转查看空间夹角。","理想方向的夹角分别为 180°、120° 和约 109.5°。","线性组合给出指向不同方向的局域轨道，用于描述成键。","演化动画展示基底变化，不能当作成键过程的时间录像。","哪组理想方向适合平面三角形？","sp²","sp³","三个方向共面，等间隔 120°。"],
    molecule: ["苯环的六条碳碳键为什么等价？","先想象三个固定双键，预测是否应有两种键长。","切换到苯环，分别显示 σ 骨架、p 轨道和离域 π 云。","观察六个平行 p 轨道与环平面上下的连续分布。","六个碳共同形成离域 π 体系，基态苯环中的六条碳碳键等价。","交替单双键的画法是共振式，分子不会在两种画法间来回跳变。","苯分子的六个碳是否共面？","共面","不共面","每个碳近似采取平面三角形的 sp² 成键方式。"],
    OS: ["同族元素为何形成不同大小的分子？","比较常温下的氧和硫，预测哪种分子含有更多原子。","选择 O₂ 与 S₈ 对比，旋转观察八元环。再选择 H₂O 与 H₂S。","O₂ 只有两个原子，S₈ 呈非平面环。常压下氧和硫的沸点相差约 628 °C。","氧的 2p 轨道有效侧向重叠，有利于形成 π 键。硫常以多个单键连接成环。","沸腾主要涉及分子间作用力。双原子分子只有一条键轴，无三原子键角。","常温下硫呈固态，能否仅凭 S–S 键能解释？","不能","可以","还需考虑分子大小、分子间作用力和晶体堆积。"],
    N: ["氨接受质子后，空间结构如何变化？","先判断 NH₃ 的孤电子对是否占据空间。","在 N 族中切换 NH₃ 与 NH₄⁺，比较氮周围的原子数和方向。","NH₃ 为三角锥形，键角约 107°。NH₄⁺ 为正四面体，键角约 109.5°。","氮的孤电子对参与成键，产物中四条 N–H 键等价。","配位描述电子对的来源。产生的铵根中不能指定某一根键始终特殊。","NH₄⁺ 中有几种 N–H 键长？","一种","两种","四个氢在理想四面体中对称等价。"],
    history: ["怎样区分能量变化、反应速率与用途？","从四段科学史中找出一个技术目标和一项社会责任。","用上一时期和下一时期切换，观察气体膨胀、风险管理、固氮和缓冲示意。","工业固氮消耗 N₂，早期部分气囊则生成气体。氮在不同过程中扮演不同角色。","总焓变来自所有成键与断键的能量收支，速率还受反应途径和活化能影响。","示意图只说明原理。危险材料不能在课堂或家庭中尝试制备或触发。","放热越多就一定反应越快吗？","不一定","一定","焓变和活化能描述不同的问题。"],
    ClBr: ["氯和溴的沸点为何不同？","预测两种非极性分子中哪一种更容易液化。","选择 Cl₂ 与 Br₂，比较电子云范围与瞬时偏移。","两者都没有永久偶极，常压沸点分别约为 −34 °C 与 59 °C。","Br₂ 的电子云较易变形，分子间色散力较强。","沸点变化不等于共价键断裂。电子云偏移图只表示瞬时状态。","两种纯气体各自在常压下从高温冷却，哪种先液化？","Br₂","Cl₂","从高温冷却先到达较高的沸点。"],
    hx_acids: ["为何 HF 在水中是弱酸？","先预测只看电负性能否判断酸性。","移动解离进度，比较三条 H–X 键及键能图。","H–F 键气相解离能约 565 kJ/mol，高于 H–Cl 和 H–Br。","水中质子转移的平衡还受溶剂化等因素影响，HF 只部分电离。","滑杆是过程示意，百分数不能当作实际电离度。","同浓度稀 HCl 与 HBr，能用 pH 明显区分吗？","很难","能","水的拉平效应使二者均近似完全电离。"],
    oxo_acids: ["末端氧怎样影响给质子能力？","固定中心元素，比较羟基以外的氧原子数。","观察 HClO 与 HClO₄，依次读取四个酸的 pKa。","同系列中，非羟基氧增多，pKa 总体降低。","诱导效应与共轭碱中的电荷分散有助于失去质子。","酸性和氧化性要分开判断。","同系列中哪个酸较弱？","HClO","HClO₄","本组数据中 HClO 的 pKa 更大。"],
    bases_compare: ["难溶、弱碱和两性有什么区别？","比较相同浓度的氨水和 NaOH，猜测哪种提供更多 OH⁻。","拖动滑杆，比较 NaOH 解离与 NH₃ 接受质子的示意。","0.10 mol/L 氨水中约 1.3% 的氨接受质子，NaOH 则近似完全解离。","NH₃ 与水建立平衡。Al(OH)₃ 则能与酸或强碱反应。","两性不能由一根溶解度柱线判定。","哪种能与酸和强碱都反应？","Al(OH)₃","NaOH","Al(OH)₃ 在两类介质中都能转化成可溶物种。"],
    titration: ["等当点一定在 pH 7 吗？","设想相同浓度强碱分别滴定盐酸和醋酸。","选醋酸，将体积调至 10 和 20 mL，再与盐酸比较。","25 °C，用 0.10 mol/L NaOH 滴定等浓度醋酸，半滴定点 pH 约 4.76，等当点约 8.73。","醋酸根水解使等当点溶液显碱性。","等当点由化学计量决定，终点由观察到的变色决定。","醋酸被等物质的量 NaOH 中和后呈什么性？","碱性","中性","醋酸根可接受水中的质子，生成 OH⁻。"],
    ionization: ["同浓度的酸为何 pH 不同？","先比较酸的总浓度和实际水合质子浓度。","切换盐酸、醋酸和次氯酸，记录 pH 与电离度。","所示三种酸等浓度时，HCl 的 pH 最低，HClO 的 pH 最高。","弱酸电离受平衡常数和初始浓度共同影响。","粒子数量经过放大，定量判断以浓度为准。","哪种溶液保留更多未电离分子？","同浓度 HClO","稀盐酸","HClO 的 Ka 很小，只有少部分电离。"],
    hydrolysis: ["盐溶液为何也有酸碱性？","找出可能给出或接受质子的离子。","逐个切换三种盐，比较水合质子与氢氧根的浓度读数。","25 °C、0.10 mol/L 下，NH₄Cl 的 pH 约 5.13，NaClO 约 10.26。","NH₄⁺ 能给出质子，ClO⁻ 可接受质子。旁观离子参与电荷平衡。","三维粒子经放大，柱图极短的项目请看数值。盐的浓度也会改变 pH。","在 NH₄Cl 水溶液中谁浓度稍大？","Cl⁻","NH₄⁺","部分 NH₄⁺ 转化为 NH₃，氯离子浓度接近初始盐浓度。"],
    disproportionation: ["一种元素能同时被氧化和还原吗？","看起点与终点的氧化数，预测两条分支。","先查看默认案例，再选择 NO₂ 溶于水，拖动进度比较价态的升降。","在 NO₂ 与水的例子里，氮从 +4 分别变为 +5 和 +2。","两个氮各升一价，另一个氮降两价。电子得失相等。","弧线记录电子得失，不能当成实际运动轨迹。","3 mol NO₂ 按图中总反应转移多少电子？","2 mol","4 mol","只计得到或失去的一侧，不把二者相加。"],
    comproportionation: ["不同价态如何汇合到同一价态？","先辨认两种反应物中同一元素的氧化数。","选择归中案例，查看两条箭头和配平方程。仅使用虚拟模型。","若两个起始价态分别为 +1 与 −1，终点为 0，两边每个原子的变化量均为 1。","高价部分得电子，低价部分失电子，变化总数相等。","不要把图示当作实验步骤。含氯清洁剂严禁与酸性清洁剂混用。","氧化数降低的一方发生什么变化？","还原","氧化","氧化数降低对应得到电子。"],
    period3: ["为什么 Mg 的第一电离能高于 Al？","先猜测三个原子各移去第一个电子时的难易顺序。","播放电离示意，分别阅读第一电离能与累计能量。","气态 Mg 和 Al 的第一电离能约为 738 和 578 kJ/mol。","Mg 的 3s 亚层已满，Al 的第一个被移去的电子来自能量较高的 3p。","第一电离能与累计值不同，也不能单独预测水中反应速率。","移去全部价电子的累计能量谁更高？","Al","Mg","Al 要移去三个价电子，累计能量约 5139 kJ/mol。"],
    alkali: ["同族金属的外层电子有何变化？","比较锂、钠、钾的电子层数和半径。","依次选择三种元素，仅通过虚拟动画观察。","Li、Na、K 的第一电离能依次约为 520、496、419 kJ/mol。","外层电子距离原子核更远，屏蔽效应增大。","反应现象是示意，时间轴未按实验速率标定。请勿自行操作。","气态原子中哪一个最容易失去第一个电子？","K","Li","在这组三种元素中，K 的第一电离能最低。"],
    amphoteric: ["为什么酸和强碱都能使沉淀溶解？","预测改变介质会怎样影响氢氧化铝。","切换三种介质，数铝的近邻氧。再拖动滑杆，观察下方沉淀。","固体局部和酸中水合离子各有六个近邻氧，强碱中有四个。过量酸或强碱都能溶解沉淀。","酸中形成水合铝离子，强碱中可形成四羟基合铝酸根。","两性不代表中性时就易溶。","两种介质中铝的氧化数是否改变？","不改变","改变","铝仍为 +3 价，这里不涉及铝的氧化还原。"],
    trend: ["为什么氙比氦更容易液化？","同一压力下从高温冷却，猜哪种气体先液化。","改变瞬时极化示意强度，对照 He 至 Xe 的半径与沸点。","常压沸点从 He 的约 −269 °C 升至 Xe 的约 −108 °C。","原子电子云越容易变形，邻近原子间的伦敦色散力通常越强。","闭壳层不等于没有瞬时偶极。示意强度不改变真实沸点。","纯氩和纯氪各自在常压下冷却，哪种先液化？","Kr","Ar","氪的常压沸点约 −153 °C，高于氩的 −186 °C。"],
    discharge: ["不同气体的辉光为什么不同？","预测换一种气体后谱线位置会不会变。","选两种气体，在模型中开启放电，比较谱线。","不同元素出现不同的一组特征波长。","原子从较高能级跃迁至较低能级时发出光子，其能量与能级差相等。","调整亮度不会把一种元素的能级变成另一种。","光子能量越大，波长怎样变化？","变短","变长","真空中 E = hc/λ。"],
    fluorides: ["氙的两种氟化物为何形状不同？","先数氙周围的成键电子对与孤电子对。","切换 XeF₂、XeF₄，观察孤电子对在空间中的排布。","XeF₂ 为直线形，键角 180°。XeF₄ 为平面正方形，相邻键角 90°。","XeF₄ 中两对孤电子对处于相对位置，四个氟共面。","电子对几何不同于分子几何。","XeF₄ 的相邻 F–Xe–F 键角约为多少？","90°","109.5°","平面正方形的相邻方向互相垂直。"],
    carbon: ["同样是碳，为什么导电性不同？","先比较每个碳原子连接了几个近邻。","切换金刚石和石墨，旋转观察三维网络和层状结构。","金刚石中每个碳有四个近邻，石墨层内有三个。","石墨层内存在离域 π 电子，金刚石中价电子主要参与局域 σ 键。","石墨导电具有方向性。画面只截取了晶体的一部分。","哪种结构容易沿层滑移？","石墨","金刚石","石墨层间作用比层内共价键弱得多。"],
    co2_sio2: ["相似的化学式意味着相似的晶体吗？","尝试在两侧各找一个独立分子。","旋转 CO₂ 与 SiO₂，观察连接是否延伸到相邻单元。","干冰中有独立 CO₂ 分子，石英中 Si 与四个 O 相连。","石英的共价网络通过共享氧延伸，化学式表示原子数之比。","干冰升华通常不破坏分子内的 C=O 键。","理想石英中 1 mol SiO₂ 有多少 Si–O 键？","4 mol","2 mol","每个 Si 连着四个氧，从硅的一侧计数不重复。"],
    phosphorus: ["白磷结构中的角张力来自哪里？","找出四面体的顶点和中心，判断磷原子在哪。","旋转 P₄ 和红磷局部模型，比较相邻键方向。","P₄ 的每个面是等边三角形，P–P–P 键角为 60°。","顶点处的小键角带来角张力，聚合结构允许更大的局部键角。","红磷图只是一种局部示意。白磷有剧毒且易自燃，不能自行操作。","P₄ 的 60° 与甲烷的 109.5° 是否矛盾？","不矛盾","矛盾","前者在四面体顶点量角，后者在中心量角。"],
    organic: ["有机肥中的氮怎样转化为可利用的形态？","预测有机物中的氮能否都直接进入植物。","选择农家有机肥，拖动矿化进度，再查看草木灰。","模型展示尿素转化和铵态氮的形成。草木灰主要提供钾，显碱性。","微生物和酶参与养分转化，酸碱环境会影响铵与氨的平衡。","历史柱图是教学示意。离子比例还取决于实际土壤条件。","偏碱条件下，哪种含氮粒子更易挥发？","NH₃","NH₄⁺","碱性增强使平衡偏向分子态的氨。"],
    synthetic: ["肥料袋上的百分数能直接比较吗？","先确认每个百分比对应氮、磷还是钾。","切换 N、P、K 与复合肥。对照图表中各行的折合基准。","尿素含氮约 46.7%，商品氯化钾常按约 60% K₂O 当量标示。","P 和 K 的含量常按对应氧化物的等效质量表示，便于统一计量。","折合量不表示肥料中真的含有这些氧化物。包膜释放受环境影响。","KH₂PO₄ 能否直接提供氮？","不能","能","化学式只含 K、H、P 和 O。总折合养分约 86.8%，没有氮。"],
    impact: ["增加同一种肥料就能持续增产吗？","猜测缺磷条件下额外补氮能否消除限制。","依次选择均衡、缺磷和过量，观察植株及水体示意。","不同缺素状态呈现不同限制，过量情形显示养分流失的风险。","养分间存在共同限制。进入水体的氮和磷可能促进藻类大量生长。","图示指数与植株大小不是产量预测，历史相关性也不等于单一因果关系。","缺磷时应优先诊断哪种元素的供给？","P","N","应先确认限制因素，再根据土壤和作物需求决定用量。"]
  };
  const evidenceQuestions = {
    "iron": "Fe²⁺ 和 Fe³⁺ 的未成对电子各有几个？",
    "copper": "水和氨作配体时，吸收带各在什么位置？",
    "NO2": "比较三种含氮粒子，氮的氧化数各是多少？",
    "atomic": "固定 n 为 3，径向节点数怎样变化？",
    "hybrid": "三种杂化方式分别对应什么理想夹角？",
    "molecule": "六个碳原子的 p 轨道方向有什么共同点？",
    "OS": "哪种分子呈环状？两者的常压沸点差多少？",
    "N": "数一数，氮周围的氢增加一个后，键角怎样变化？",
    "history": "找出一项消耗氮气和一项生成气体的技术。",
    "ClBr": "按常压沸点高低排列氯和溴。",
    "hx_acids": "三条键中，哪一条的气相解离能最大？",
    "oxo_acids": "从 HClO 到 HClO₄，pKa 有何变化？",
    "bases_compare": "0.10 mol/L 氨水中有多少比例的氨接受了质子？",
    "titration": "醋酸滴定至 10 mL 和 20 mL 时，pH 各是多少？",
    "ionization": "同浓度时，盐酸和醋酸谁提供的水合质子更多？",
    "hydrolysis": "氯化铵和次氯酸钠的 pH 分别是多少？",
    "disproportionation": "选择 NO₂ 溶于水，找出氮的两个终态。",
    "comproportionation": "观察 +1 价和 −1 价氯归中，各变化了几价？",
    "period3": "比较 Mg 和 Al，哪一个更难失去首个电子？",
    "alkali": "从 Li 到 K，第一电离能怎样变？",
    "amphoteric": "改变介质后，哪些情况下沉淀减少？",
    "trend": "读出 He 和 Xe 的常压沸点，比较大小。",
    "discharge": "换气体后，谱线位置有什么变化？",
    "fluorides": "比较两个氙氟化物的空间构型和键角。",
    "carbon": "金刚石和石墨中，每个碳直接连着几个碳？",
    "co2_sio2": "哪一种模型中能找到独立分子？",
    "phosphorus": "P₄ 中三个相邻顶点构成多大的键角？",
    "organic": "从农家肥切换到草木灰，两者的养分有什么不同？",
    "synthetic": "尿素和商品氯化钾的百分数分别按什么计算？",
    "impact": "比较均衡和过量两种情景，注意植株与水体的变化。"
};
  const groups = {
    orbitals:['atomic','hybrid','molecule'], elements:['OS','N','NO2','history','ClBr'],
    acidbase:['hx_acids','oxo_acids','bases_compare','titration','ionization','hydrolysis'],
    redox:['disproportionation','comproportionation'], metals:['period3','alkali','amphoteric'],
    noblegas:['trend','discharge','fluorides'], csip:['carbon','co2_sio2','phosphorus'],
    transition:['iron','copper'], fertilizer:['organic','synthetic','impact']
  };
  for(const [key,a] of Object.entries(lab.Courses.records)){
    if(Object.hasOwn(lessons,key))throw Error('Duplicate course '+key);
    lessons[key]=a.row;
    evidenceQuestions[key]=a.ask;
    (groups[a.topic] ||= []).push(key);
  }
  function route(id,key){
    if(id==='orbitals' && key==='bonding')return {subMode:key,demo:location.hash.split('/')[2]};
    if (!Object.hasOwn(groups,id) || !groups[id].includes(key)) return null;
    if (id==='elements'){
      const species={OS:'O2_S8',N:'NH3',NO2:'NO2',history:'N_energy_history',ClBr:'Cl2_Br2'};
      return {family:['OS','ClBr'].includes(key)?key:'N',speciesId:species[key]};
    }
    if(id==='redox')return {kind:key};
    if(id==='acidbase' && groups.acidbase.indexOf(key)<3)return {subMode:'strength',caseId:key};
    return {subMode:key};
  }
  const names = ['提问','观察','证据','解释','辨析','自测'];
  const labels = ['提出问题','交互观察','提取证据','微观解释','易错辨析','迁移自测'];
  const byId = id => document.getElementById(id);
  let current, answer, topic, supplement;
  function show(i) {
    if(!supplement)lab.Portfolio.mark(topic,current,i);
    const root = byId('lesson');
    const row = supplement?.row || lessons[current];
    root.querySelectorAll('[data-step]').forEach((b,j) => b.setAttribute('aria-pressed',String(i===j)));
    const body = byId('lessonText');
    body.textContent = row[i+1];
    byId('stepName').textContent = (i+1) + ' / 6　' + labels[i];
    const controls = byId('lessonActions');
    controls.replaceChildren();
    const button = (title, callback, cls) => {
      const b=document.createElement('button');
      b.type='button'; b.textContent=title; b.className=cls;
      b.addEventListener('click',callback);
      controls.append(b);
      return b;
    };
    byId('feedback').textContent='';
    if(i===2){
      body.textContent=supplement?.evidence || evidenceQuestions[current];
      const reveal=button('核对证据',()=>{
        byId('feedback').textContent=row[3];
        reveal.disabled=true;
        reveal.textContent='已显示证据';
      },'choice');
    }
    if(i===5){
      const choices = current.charCodeAt(current.length-1)%2 ? [8,7] : [7,8];
      choices.forEach(k=>{
        const b=button(row[k],()=>{
          if(!supplement)lab.Classroom.diagnoseLesson(k===7);
          answer=k;
          controls.querySelectorAll('.choice').forEach(el=>el.setAttribute('aria-pressed',String(el===b)));
          byId('feedback').textContent=k===7?'答对了。'+row[9]:'再想一想。'+row[9];
        },'choice');
        b.setAttribute('aria-pressed',String(answer===k));
        if(answer===k)byId('feedback').textContent=k===7?'答对了。'+row[9]:'再想一想。'+row[9];
      });
      button('重新探究',()=>{answer=null;byId('classHint').hidden=true;show(0)},'next-step');
    }else{
      if(i===1 && window.innerWidth<=820)button('回到舞台',()=>byId('btnTogglePanel').click(),'choice');
      button(names[i+1]+' →',()=>show(i+1),'next-step');
    }
  }
  function refresh(id){
    const q=sel=>byId('panelMount').querySelector(sel);
    const on=attr=>q('[data-'+attr+'].is-active')?.dataset[attr];
    let key=on('sub');
    if(id==='elements'){
      const featured=byId('elSelFeatured').value;
      key=featured==='N_energy_history'?'history':featured==='NO2'?'NO2':on('fam');
    }
    if(id==='redox')key=on('kind');
    if(key==='strength')key=byId('abSelCase').value;
    const animation=id==='orbitals' && key==='bonding';
    const examples=window.OrbitalLab.BondExamples;
    const example=id==='elements' ? byId('elSelFeatured').value : id==='orbitals' && key==='molecule' ? on('mol') : '';
    const extra=animation ? window.OrbitalLab.Bonding.active : examples[example] || null;
    if(animation)key='atomic';
    if(!lessons[key]||!groups[id]?.includes(key))return;
    const demo=animation && window.OrbitalLab.Bonding.key;
    const suffix=animation ? '/bonding'+(demo==='h2'?'':'/'+demo) : groups[id][0]===key?'':'/'+key;
    const hash='#'+id+suffix;
    if(location.hash!==hash)history.replaceState(animation ? {subMode:'bonding',demo} :
      topic!==id && history.state ? history.state : route(id,key),'',hash);
    if(!byId('steps').children.length){
      names.forEach((title,j)=>{
        const btn=document.createElement('button');
        btn.type='button';btn.dataset.step=j;btn.textContent=title;
        btn.setAttribute('aria-label',labels[j]);
        btn.onclick=()=>show(j);
        byId('steps').append(btn);
      });
    }
    if(key!==current||topic!==id||supplement!==extra){
      supplement=extra;
      const row=extra?.row || lessons[key];
      current=key;topic=id;answer=null;
      byId('training').hidden=!!extra;
      if(!extra)lab.Training.mount(id,key,row);
      lab.Classroom.mount(id,key,extra);
      byId('lesson').dataset.lesson=key;
      byId('inquiry').textContent=row[0];
      byId('quickRead').open=false;
      byId('stageEvidence').textContent=row[3];
      show(0);
    }
  }
  lab.Lessons = {retry(){answer=null;show(5)},refresh,route,groups,lessons,evidenceQuestions};
})(window.ChemLab);
