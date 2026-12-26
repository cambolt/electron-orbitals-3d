(function (global) {
  'use strict';

  const ChemLab = (global.ChemLab = global.ChemLab || {});

  const CATEGORIES = ['氢化物', '单质', '氧化物', '含氧酸 / 盐'];

  const ELEMENT_FAMILIES = {
    N: {
      id: 'N',
      label: 'N 族（氮）',
      valences: [5, 4, 2, 0, -3],
      accent: '#60a5fa',
      tour: ['N2', 'NO', 'NO2', 'NO3', 'NH3', 'NH4', 'N_energy_history'],
      tourTitle: '氮族转化与安全发展史',
      featured: [
        { id: 'N_energy_history', label: '★ 含氮高能分子与安全发展史（4期）' },
        { id: 'NO3', label: 'NO₃⁻ 离域大 π 键 Π₄⁶' },
        { id: 'NH4', label: 'NH₃ → NH₄⁺ 配位键形成' },
        { id: 'N2', label: 'N₂ 叁键高稳定性' }
      ],
      legend: [
        { color: '#3b82f6', label: 'N 氮原子' },
        { color: '#ef4444', label: 'O 氧原子' },
        { color: '#e2e8f0', label: 'H 氢原子' },
        { color: '#fbbf24', label: '孤对电子 / 离域 π' }
      ],
      species: {
        NH3: {
          id: 'NH3', formula: 'NH₃', name: '氨气', valence: -3, cat: 0,
          shape: '三角锥形', angle: '107°', hybrid: 'sp³（1 对孤对电子）',
          equation: 'N₂ + 3H₂ ⇌ 2NH₃（高温高压、催化剂）',
          coreConclusion: '氨气分子呈三角锥形（键角 107°），极易溶于水显弱碱性，是典型碱性气体与氮肥工业源头。',
          microTheory: 'N 原子采取 sp³ 杂化，4 个杂化轨道中 1 个被孤对电子占据。孤对电子云更肥大、斥力强于成键电子对，把理想正四面体 109.5° 压缩到 107°。',
          examAndApp: '易错点：NH₃ 是非电解质，其水溶液氨水因生成 NH₃·H₂O 部分电离出 OH⁻ 才显碱性；N 处于 −3 最低价，只具还原性。',
          bridge: { label: '下一讲：查看 NH₃·H₂O 弱碱成因', topic: 'acidbase', options: { subMode: 'strength', caseId: 'bases_compare' } }
        },
        NH4: {
          id: 'NH4', formula: 'NH₄⁺', name: '铵根离子', valence: -3, cat: 3,
          shape: '正四面体', angle: '109.5°', hybrid: 'sp³，四条 N–H 键等价',
          equation: 'NH₃ + H⁺ = NH₄⁺（键角 107° → 109.5°）',
          coreConclusion: 'NH₃ 的孤对电子配位给 H⁺ 空轨道后，生成高度对称的正四面体 NH₄⁺，键角恢复到 109.5°。',
          microTheory: '配位键一旦形成，与其余 3 条普通 N–H 共价键在键长、键能和空间分布上完全等价（电子云均匀重排）。',
          examAndApp: '重要应用：铵态氮肥（如 NH₄Cl）不能与草木灰等碱性物质混施，否则 NH₄⁺ 与 OH⁻ 反应放出 NH₃ 降低肥效。',
          bridge: { label: '前往专题 3：查看 NH₄Cl 盐类水解', topic: 'acidbase', options: { subMode: 'hydrolysis', saltId: 'NH4Cl' } }
        },
        N2: {
          id: 'N2', formula: 'N₂', name: '氮气', valence: 0, cat: 1,
          shape: '直线型', angle: '双原子分子无键角', hybrid: 'sp（1σ + 2π 叁键）',
          equation: 'N₂ + O₂ ⇌ 2NO（放电或高温）',
          coreConclusion: 'N₂ 分子内含有极强的 N≡N 叁键（键能 946 kJ/mol），常温下化学性质极稳定，可用作食品与焊接保护气。',
          microTheory: '两个 N 原子各采用 sp 杂化，头碰头形成 1 条 σ 键，两对未杂化 p 轨道肩并肩重叠形成 2 条正交 π 键，电子云如紧凑圆柱紧密包裹双核。',
          examAndApp: '联想：工业合成氨需要高温高压催化剂，正是为了打断坚固的 N≡N 叁键；豆科植物根瘤菌则能在常温下实现生物固氮。'
        },
        NO: {
          id: 'NO', formula: 'NO', name: '一氧化氮', valence: 2, cat: 2,
          shape: '直线型', angle: '双原子分子无键角', hybrid: '含未成对单电子',
          equation: '2NO + O₂ = 2NO₂（常温自发快速）',
          coreConclusion: 'NO 是无色难溶于水的气体，因含奇数个价电子而极不稳定，遇氧气立即被氧化为红棕色 NO₂。',
          microTheory: 'N 与 O 的总价电子数为 5 + 6 = 11，分子中必然存在 1 个未成对单电子（自由基特征），因此反应活化能极低，无需点燃即可与 O₂ 化合。',
          examAndApp: '易错点：实验室收集 NO 只能用排水法而不能用排空气法；汽车尾气中 NO 可与 NH₃ 发生归中反应脱硝。',
          bridge: { label: '前往专题 4：NH₃ + NO 归中脱硝动画', topic: 'redox', options: { kind: 'comproportionation', reactionId: 'nh3_no' } }
        },
        NO2: {
          id: 'NO2', formula: 'NO₂', name: '二氧化氮', valence: 4, cat: 2,
          shape: 'V 形（折线型）', angle: '134°', hybrid: 'sp²（离域 π 键）',
          equation: '3NO₂ + H₂O = 2HNO₃ + NO',
          coreConclusion: 'NO₂ 为红棕色有毒气体，存在二聚平衡 2NO₂ ⇌ N₂O₄（正反应放热），且溶于水时发生歧化反应。',
          microTheory: 'N 上 1 个未成对单电子所在的杂化轨道对成键电子排斥力较弱（弱于完整孤对电子），因此键角被张开至 134°，远大于 SO₂（119°）。',
          examAndApp: '高频考点：加压或降温时 2NO₂ ⇌ N₂O₄ 正向移动，气体颜色先加深后变浅（加压瞬间浓度增大）。',
          bridge: { label: '前往专题 4：演示 NO₂ + H₂O 歧化', topic: 'redox', options: { kind: 'disproportionation', reactionId: 'no2_h2o' } }
        },
        NO3: {
          id: 'NO3', formula: 'NO₃⁻', name: '硝酸根 / HNO₃', valence: 5, cat: 3,
          shape: '平面三角形', angle: '120°', hybrid: 'sp² + 离域 Π₄⁶',
          equation: '3Cu + 8H⁺ + 2NO₃⁻ = 3Cu²⁺ + 2NO↑ + 4H₂O',
          coreConclusion: 'NO₃⁻ 中 4 个原子共面、键角严格 120°，所有 N–O 键长相等；N 处于 +5 最高价，强酸性溶液中展现极强氧化性。',
          microTheory: '中心 N 采用 sp² 杂化与 3 个 O 形成 σ 骨架，剩余 4 条垂直 pz 轨道肩并肩组成 4 中心 6 电子离域大 π 键 Π₄⁶，负电荷均匀分散到 3 个 O 上，稳定性显著提高。',
          examAndApp: '易错点：浓硝酸与铜反应生成 NO₂，稀硝酸生成 NO；冷的浓硝酸能使 Fe、Al 表面形成致密氧化膜而钝化。'
        },
        N_energy_history: {
          id: 'N_energy_history', formula: '含氮发展史', name: '高能键能差与安全应用', valence: 0, cat: 1,
          isCompare: true,
          shape: '成键与断键的能量收支', angle: '946 kJ/mol', hybrid: '键能差放热与气体膨胀',
          equation: '断键吸能，成键放能。放热反应的 ΔH < 0。',
          coreConclusion: '含氮高能分子快速释放能量的本质：反应物中脆弱的 N–O 或 N–N 单键断裂，瞬间重组为自然界最牢固之一的 N≡N 叁键，释放巨大键能差并产生大量气体！',
          microTheory: '（拖动底部时间轴切换 4 个历史阶段：古代黑火药 → 诺贝尔安全稳定化 → 哈伯-博施氮肥 → 现代汽车安全气囊）',
          examAndApp: '安全与伦理：同一氮化学既造就了工程爆破，也催生了养活全球数十亿人的氮肥工业与毫秒级保护生命的安全气囊；本演示仅讲解热力学原理与科学史，严禁任何危险实验模仿。'
        }
      },
      edges: [
        ['NH3', 'NH4'],
        ['N2', 'NH3'],
        ['N2', 'NO'],
        ['NO', 'NO2'],
        ['NO2', 'NO3']
      ]
    },

    OS: {
      id: 'OS',
      label: 'O / S 族（氧硫）',
      valences: [6, 4, 0, -1, -2],
      accent: '#eab308',
      tour: ['O2_S8', 'H2O_H2S', 'S8', 'Sn_chain', 'vulcanized_rubber'],
      tourTitle: 'O/S 差异、硫多分子态与硫化橡胶',
      featured: [
        { id: 'O2_S8', label: '对比：O₂ vs S₈ 电子云与成键' },
        { id: 'H2O_H2S', label: '对比：H₂O vs H₂S 极性与氢键' },
        { id: 'S8', label: 'S₈ 斜方硫（皇冠环结构）' },
        { id: 'Sn_chain', label: 'Sₙ 弹性硫（受热开环长链）' },
        { id: 'vulcanized_rubber', label: '重要应用：硫化橡胶二硫键交联' }
      ],
      legend: [
        { color: '#ef4444', label: 'O 氧原子' },
        { color: '#eab308', label: 'S 硫原子 / 交联桥' },
        { color: '#e2e8f0', label: 'H 氢原子' },
        { color: '#38bdf8', label: '橡胶碳链主干' }
      ],
      species: {
        O2_S8: {
          id: 'O2_S8', formula: 'O₂/S₈', name: 'O₂ 与 S₈ 对比', valence: 0, cat: 1,
          isCompare: true,
          shape: '双原子小分子 vs 八元皇冠环', angle: 'O₂ 无键角，S₈ 约 108°', hybrid: '2p–2p π 键 vs 3p 单键成环',
          equation: '常温下氧为气态、硫为固态。常压沸点分别约为 −183 °C 和 445 °C。',
          coreConclusion: '同为 VIA 族元素，氧在常温下是无色气体 O₂，硫却是淡黄色固体 S₈。根本原因在于 2p 与 3p 电子云尺寸及 π 键重叠能力的巨大差异。',
          microTheory: 'O 原子半径小（66 pm），2p 电子云紧凑，能形成稳定的 p–p π 键构成双原子 O=O 小分子，色散力极弱；S 原子半径大（104 pm），3p 电子云弥散、键长较长，难以有效肩并肩形成 π 键，转而以两条坚固的 S–S σ 单键相互连接并闭合成 8 原子皇冠环 S₈（相对分子质量 256，色散力极大）。',
          examAndApp: '规律推广：同主族第二周期元素（N、O、C）易形成多重 π 键小分子（N₂、O₂、CO₂）；第三周期（P、S、Si）则偏好单键成环或网状大分子（P₄、S₈、SiO₂）。'
        },
        H2O_H2S: {
          id: 'H2O_H2S', formula: 'H₂O/H₂S', name: 'H₂O 与 H₂S 对比', valence: -2, cat: 0,
          isCompare: true,
          shape: '紧凑 V 形（氢键）vs 弥散 V 形', angle: '104.5° vs 92.1°', hybrid: '极性与电负性差异',
          equation: '沸点：H₂O (100°C) >> H₂S (−60.7°C)',
          coreConclusion: 'H₂O 沸点比 H₂S 高出 160°C 以上，且键角更大（104.5° vs 92.1°），这是电子云半径与电负性共同作用的结果。',
          microTheory: '① 电负性：O (3.44) >> S (2.58)，O–H 键极性极强，使 H₂O 间能形成强氢键（如图黄色虚线）；S 电负性低、半径大，H₂S 分子间几乎无氢键。② 键角：O 半径小、成键电子对靠近中心斥力大，键角张开；S 电子云弥散，成键电子对远离中心，键角收缩接近纯 p 轨道的 90°。',
          examAndApp: '易错点：稳定性由共价键强弱决定（H₂O > H₂S），而熔沸点由分子间作用力（氢键、色散力）决定，两者不可混淆。'
        },
        H2O: {
          id: 'H2O', formula: 'H₂O', name: '水分子', valence: -2, cat: 0,
          shape: 'V 形（2 对孤对电子）', angle: '104.5°', hybrid: 'sp³',
          equation: '2H₂ + O₂ = 2H₂O',
          coreConclusion: '极性极强的 V 形分子，广泛存在的分子间氢键赋予水异常高的沸点、比热容以及结冰体积膨胀的特性。',
          microTheory: 'O 原子采取 sp³ 杂化，两对孤对电子压缩键角至 104.5°；H 原子几乎裸露质子，与相邻水分子的 O 孤对电子形成静电型氢键。',
          examAndApp: '生活应用：水能作为良好极性溶剂溶解大多数离子晶体与极性分子，是溶液酸碱电离的舞台。'
        },
        H2O2: {
          id: 'H2O2', formula: 'H₂O₂', name: '过氧化氢', valence: -1, cat: 0,
          shape: '半开书本形（非共面）', angle: '二面角 111°', hybrid: 'sp³',
          equation: '2H₂O₂ = 2H₂O + O₂↑（MnO₂ 催化）',
          coreConclusion: 'H₂O₂ 含脆弱的 O–O 过氧键，处于 −1 中间价态，既可作氧化剂漂白杀菌，也可作还原剂放氧气。',
          microTheory: '两个 O 原子上的孤对电子在共面时排斥最大，因此分子沿 O–O 轴扭转为二面角约 111° 的“翻书型”极性结构。',
          examAndApp: '医疗消毒用 3% 双氧水，遇伤口过氧化氢酶迅速歧化分解产生 O₂ 泡沫。',
          bridge: { label: '前往专题 4：查看 H₂O₂ 分解歧化动画', topic: 'redox', options: { kind: 'disproportionation', reactionId: 'h2o2_dec' } }
        },
        O2: {
          id: 'O2', formula: 'O₂', name: '氧气', valence: 0, cat: 1,
          shape: '直线型', angle: '双原子分子无键角', hybrid: '双键（紧凑 2p 重叠）',
          equation: '3O₂ ⇌ 2O₃（高压放电）',
          coreConclusion: '氧气是地球生命呼吸与氧化反应的基石，常温为气体。',
          microTheory: 'O 原子半径小、电子云紧凑，稳定形成双键双原子小分子，分子间仅存在较弱的色散力。',
          examAndApp: '同素异形体转化（O₂ ↔ O₃）属于化学变化而非物理变化。'
        },
        S8: {
          id: 'S8', formula: 'S₈', name: '斜方硫 · 八元皇冠环', valence: 0, cat: 1,
          isCompare: true,
          shape: 'D4d 折皱皇冠环', angle: '108°', hybrid: 'sp³（8 条 S–S σ 单键）',
          equation: 'S₈(正交硫，脆) ⇌ S₈(单斜硫) ⇌ Sₙ(链状弹性硫)',
          coreConclusion: '常温下最稳定的硫单质是由 8 个 S 原子首尾相连折皱而成的“皇冠环”分子 S₈，易溶于 CS₂。',
          microTheory: '每个 S 原子以 2 条 S–S 单键连接邻近硫原子，另有 2 对孤对电子，为了减小相邻硫原子孤对电子排斥，环发生上下交替折皱（4 上 4 下），键角 108°、二面角 98°。',
          examAndApp: '硫单质处于 0 价中间价态，兼具弱氧化性（如与 Cu、Fe 反应生成低价 Cu₂S、FeS）和还原性（在氧气中燃烧生成 SO₂）。'
        },
        Sn_chain: {
          id: 'Sn_chain', formula: 'Sₙ', name: '弹性硫 · 开环螺旋长链', valence: 0, cat: 1,
          isCompare: true,
          shape: '一维螺旋锯齿长链', angle: '106°', hybrid: '热开环聚合长链',
          equation: 'S₈ (皇冠环) ⟶ 链状 ·S–S–…–S· (＞160°C) ⟶ 弹性硫',
          coreConclusion: '硫磺加热至 160°C 以上时，皇冠环 S₈ 吸收热能断裂开环并首尾聚合为含数万个原子的螺旋长链 Sₙ，液体由稀变极黏稠！',
          microTheory: '液态 Sₙ 长链之间相互缠结大幅增加流动阻力（黏度在约 187°C 达到峰值）；若将高温熔融硫迅速倒入冷水中骤冷，长链来不及恢复 S₈ 环，即得到透明有弹性的无定形“弹性硫”。',
          examAndApp: '工业联系：这种 S–S 长链的柔韧性与可断裂重组特性，正是后续「硫化橡胶」二硫键交联的化学基础！'
        },
        vulcanized_rubber: {
          id: 'vulcanized_rubber', formula: '硫化橡胶', name: '二硫键交联网络', valence: 0, cat: 3,
          isCompare: true,
          shape: '三维共价交联网络', angle: '多硫键交联桥', hybrid: '–S–S– 化学交联',
          equation: '线型生胶 (聚异戊二烯) + S₈ / 加热 ⟶ 三维网状硫化橡胶',
          coreConclusion: '拖动下方「硫化交联程度」滑块：未硫化生胶分子链彼此滑移（受热发黏、遇冷变脆）；加入硫磺形成 –S–S– 交联桥后，化为高弹耐磨的三维立体网状轮胎材料！',
          microTheory: '生胶是线型聚异戊二烯高分子，链间仅靠微弱的色散力维持，外力拉扯时链段会发生不可逆滑动。硫化时 S 原子打断部分双键或夺取 α-H，在不同碳链间建立坚固的共价二硫键/多硫键（–C–Sₓ–C–），外力拉伸时交联点起到“弹性锚定”作用，松手后熵弹性迅速驱动网状结构复原。',
          examAndApp: '工业应用：1839 年固特异发明橡胶硫化工艺，彻底改变了现代汽车轮胎、减震密封件与航空材料工业。注意：交联密度过高（如硬质橡胶 ebonite）反而会失去弹性变得坚硬脆性。'
        },
        SO2: {
          id: 'SO2', formula: 'SO₂', name: '二氧化硫', valence: 4, cat: 2,
          shape: 'V 形（极性分子）', angle: '119°', hybrid: 'sp² + 离域 Π₃⁴',
          equation: 'SO₂ + H₂O ⇌ H₂SO₃；2SO₂ + O₂ ⇌ 2SO₃',
          coreConclusion: 'SO₂ 具有酸性氧化物通性、漂白性（可逆）以及较强的还原性（可使酸性 KMnO₄ 褪色），是酸雨主要成因之一。',
          microTheory: '中心 S 原子采取 sp² 杂化，含 1 对孤对电子，压缩键角至 119°（接近 120°）；垂直轨道形成 Π₃⁴ 大 π 键。',
          examAndApp: '易错点：SO₂ 漂白品红是化合生成无色不稳定物质（加热恢复红色），与 HClO 的永久氧化漂白原理完全不同！'
        },
        SO4: {
          id: 'SO4', formula: 'SO₄²⁻', name: '硫酸根 / H₂SO₄', valence: 6, cat: 3,
          shape: '正四面体', angle: '109.5°', hybrid: 'sp³',
          equation: 'Cu + 2H₂SO₄(浓) = CuSO₄ + SO₂↑ + 2H₂O（加热）',
          coreConclusion: 'SO₄²⁻ 为高度对称的正四面体结构，S 处于 +6 最高价；浓硫酸具备吸水性、脱水性和强氧化性三大特征。',
          microTheory: 'S 与 4 个 O 原子形成等价的四面体骨架，负电荷均匀分散于 4 个氧原子上，使 H₂SO₄ 成为工业之母级强酸。',
          examAndApp: '工业检验 SO₄²⁻ 须先加稀盐酸酸化排除 Ag⁺、CO₃²⁻、SO₃²⁻ 干扰，再滴加 BaCl₂ 溶液。'
        }
      },
      edges: [
        ['H2O', 'O2'],
        ['H2O2', 'H2O'],
        ['H2O2', 'O2'],
        ['S8', 'SO2'],
        ['SO2', 'SO4'],
        ['S8', 'Sn_chain'],
        ['Sn_chain', 'vulcanized_rubber']
      ]
    },

    ClBr: {
      id: 'ClBr',
      label: 'Cl / Br 族（卤素）',
      valences: [7, 5, 1, 0, -1],
      accent: '#4ade80',
      tour: ['Cl2_Br2', 'Cl2', 'HClO', 'ClO3', 'ClO4'],
      tourTitle: '卤素电子云极化与含氧酸递变',
      featured: [
        { id: 'Cl2_Br2', label: '对比：Cl₂ vs Br₂ 电子云大小与极化率' },
        { id: 'Br2', label: 'Br₂ 红棕色液态溴分子' },
        { id: 'ClO4', label: 'ClO₄⁻ 最高价含氧酸（酸性最强）' }
      ],
      legend: [
        { color: '#22c55e', label: 'Cl 氯原子 (3层)' },
        { color: '#d97706', label: 'Br 溴原子 (4层)' },
        { color: '#ef4444', label: 'O 氧原子' },
        { color: '#e2e8f0', label: 'H 氢原子' }
      ],
      species: {
        Cl2_Br2: {
          id: 'Cl2_Br2', formula: 'Cl₂/Br₂', name: 'Cl₂ 与 Br₂ 对比', valence: 0, cat: 1,
          isCompare: true,
          shape: '较小紧凑云 vs 肥大易极化云', angle: '双原子分子无键角', hybrid: '瞬时偶极色散力对比',
          equation: '沸点：F₂(−188°C) < Cl₂(−34°C 气) < Br₂(58.8°C 液) < I₂(184°C 固)',
          coreConclusion: 'Cl₂ 常温为黄绿色气体，而同族的 Br₂ 却是深红棕色液体。本质原因是 Br 电子层多、电子云更庞大松散、更易变形极化，分子间色散力大幅增强！',
          microTheory: '观察 3D 中同步脉动的电子云包络：Cl 有 3 个电子层（共价半径 99 pm），电子云被核束缚较紧、变形性（极化率）小；Br 有 4 个电子层（共价半径 114 pm），外层电子离核远、受核引力小，电子云在邻近分子影响下容易发生不对称偏移产生更强的瞬时偶极（δ⁺/δ⁻），色散力显著强于 Cl₂，因此沸点跃升近 93°C！',
          examAndApp: '全族递变：F₂ → Cl₂ → Br₂ → I₂ 随电子云增大，颜色加深（浅黄绿 → 黄绿 → 深红棕 → 紫黑），沸点升高，但得电子能力（氧化性）减弱。',
          bridge: { label: '下一讲：比较 HF / HCl / HBr 酸强弱成因', topic: 'acidbase', options: { subMode: 'strength', caseId: 'hx_acids' } }
        },
        HCl: {
          id: 'HCl', formula: 'HCl', name: '氯化氢 / Cl⁻', valence: -1, cat: 0,
          shape: '直线型极性分子', angle: '双原子分子无键角', hybrid: '极性共价单键',
          equation: 'H₂ + Cl₂ = 2HCl（点燃或光照）',
          coreConclusion: 'HCl 极易溶于水并 在稀溶液中近似完全电离为 H₃O⁺ 与 Cl⁻（1:500 喷泉实验），是高中最重要的强酸之一。',
          microTheory: 'Cl 原子半径（99 pm）明显大于 F（71 pm），H–Cl 键长较长（127 pm）、键能（431 kJ/mol）低于 H–F（565 kJ/mol），在水合作用推动下完全断裂电离。',
          examAndApp: '对比 HF：虽然 F 电负性更大，但 H–F 键太牢导致 HF 反而是弱酸，而 HCl、HBr、HI 均为强酸！',
          bridge: { label: '前往专题 3：查看 HF vs HCl 键能对比', topic: 'acidbase', options: { subMode: 'strength', caseId: 'hx_acids' } }
        },
        HBr: {
          id: 'HBr', formula: 'HBr', name: '溴化氢', valence: -1, cat: 0,
          shape: '直线型极性分子', angle: '双原子分子无键角', hybrid: '极性单键（键长更长）',
          equation: 'HBr + H₂O = H₃O⁺ + Br⁻（完全电离）',
          coreConclusion: 'HBr 键长（141 pm）更长、键能（366 kJ/mol）更小，酸性强于 HCl，还原性也更强（易被浓硫酸氧化为 Br₂）。',
          microTheory: '随着卤素电子云增大，与 H 1s 轨道的重叠程度减弱，导致 H–X 键越来越易断，酸性按 HF << HCl < HBr < HI 递增。',
          examAndApp: '易错点：实验室制 HBr 不能用浓硫酸与 NaBr 反应（会产生红棕色 Br₂ 和 SO₂ 副产物），应改用浓磷酸。'
        },
        Cl2: {
          id: 'Cl2', formula: 'Cl₂', name: '氯气', valence: 0, cat: 1,
          shape: '直线型', angle: '双原子分子无键角', hybrid: '非极性单键',
          equation: 'Cl₂ + H₂O ⇌ HCl + HClO',
          coreConclusion: '黄绿色剧毒气体，密度比空气大，溶于水发生可逆歧化反应形成含 7 种微粒（3 分子 4 离子）的新制氯水。',
          microTheory: 'Cl–Cl 键能（243 kJ/mol）相对适中，使氯气在常温下既能氧化金属与非金属，也能在碱液中剧烈歧化。',
          examAndApp: '工业上通过氯气通入冷的 NaOH 溶液制备 84 消毒液，通入热的浓碱则制氯酸钾。',
          bridge: { label: '前往专题 4：Cl₂ + OH⁻ 冷/热双路径歧化', topic: 'redox', options: { kind: 'disproportionation', reactionId: 'cl2_oh' } }
        },
        Br2: {
          id: 'Br2', formula: 'Br₂', name: '液溴', valence: 0, cat: 1,
          shape: '直线型（更大电子云）', angle: '双原子分子无键角', hybrid: '非极性单键（228 pm）',
          equation: 'Cl₂ + 2Br⁻ = 2Cl⁻ + Br₂（氯水置换溴）',
          coreConclusion: '室温下唯一呈液态的非金属单质，易挥发为红棕色溴蒸气，微溶于水、易溶于苯或 CCl₄ 等有机溶剂。',
          microTheory: 'Br 电子云庞大且极化率高，因此不仅本身分子间色散力大（液态），还特别容易溶解于非极性有机溶剂中形成强诱导相互作用（相似相溶）。',
          examAndApp: '保存液溴通常采用“水封法”防止挥发，且不能使用橡胶塞（溴会腐蚀橡胶双键）。'
        },
        HClO: {
          id: 'HClO', formula: 'HClO', name: '次氯酸', valence: 1, cat: 3,
          shape: 'V 形（极弱酸）', angle: '103°', hybrid: 'sp³（O 为中心）',
          equation: '2HClO = 2HCl + O₂↑（光照）',
          coreConclusion: '酸性极弱（弱于碳酸），但强氧化性可杀菌消毒、永久漂白；必须避光密封保存。',
          microTheory: 'HClO 分子中没有额外的非羟基氧（写成 HO–Cl），O–H 键极化程度有限，质子不易离去，且共轭碱 ClO⁻ 负电荷集中在一个 O 上不稳定。',
          examAndApp: '高能联系：从 HClO 到 HClO₄ 每多一个非羟基氧，酸性增强约 10⁵ 倍！',
          bridge: { label: '前往专题 3：查看含氧酸非羟基氧规律', topic: 'acidbase', options: { subMode: 'strength', caseId: 'oxo_acids' } }
        },
        ClO3: {
          id: 'ClO3', formula: 'ClO₃⁻', name: '氯酸根（HClO₃）', valence: 5, cat: 3,
          shape: '三角锥形', angle: '107°', hybrid: 'sp³（1 对孤对电子）',
          equation: '3Cl₂ + 6OH⁻ = 5Cl⁻ + ClO₃⁻ + 3H₂O（加热）',
          coreConclusion: '氯气在热碱溶液中歧化生成 ClO₃⁻；含有 2 个非羟基氧，对应 HClO₃ 已是强酸且具强氧化性。',
          microTheory: 'Cl(+5) 带有高正电性并连接 2 个强吸电子双键氧，使 O–H 电子云大幅向 Cl 端偏移，促进 H⁺ 电离。',
          examAndApp: '火柴头与烟花中常利用 KClO₃ 的强氧化性，但储存必须严禁撞击与混入还原剂。',
          bridge: { label: '前往专题 4：ClO₃⁻ + Cl⁻ 酸性归中反应', topic: 'redox', options: { kind: 'comproportionation', reactionId: 'clo3_cl' } }
        },
        ClO4: {
          id: 'ClO4', formula: 'ClO₄⁻', name: '高氯酸根（HClO₄）', valence: 7, cat: 3,
          shape: '正四面体', angle: '109.5°', hybrid: 'sp³',
          equation: '酸性顺序：HClO < HClO₂ < HClO₃ < HClO₄',
          coreConclusion: 'Cl(+7) 含 3 个非羟基氧，负电荷在 4 个氧上完全均摊，使 HClO₄ 成为最强的常见无机含氧酸。',
          microTheory: '3 个末端氧原子极强的吸电子诱导效应抽干了 O–H 键电子密度，使质子几乎无束缚离去；同时高度对称的正四面体共轭碱 ClO₄⁻ 极其稳定。',
          examAndApp: '记忆口诀（鲍林规则）：含氧酸写成 (HO)ₘROₙ，非羟基氧 n 越大，酸性越强（n=0 弱酸，n=1 中强酸，n=2 强酸，n=3 超强酸）。'
        }
      },
      edges: [
        ['Cl2', 'HCl'],
        ['Cl2', 'Br2'],
        ['Br2', 'HBr'],
        ['Cl2', 'HClO'],
        ['Cl2', 'ClO3'],
        ['ClO3', 'ClO4']
      ]
    }
  };

  const N_HISTORY_STAGES = [
    {
      era: '唐宋时期',
      title: '古代火药与能量转化',
      moleculeName: '气体膨胀与热效应',
      shapeLabel: '氮气与二氧化碳示意',
      bondMetric: '断键吸能，成键放能',
      hybridNote: '化学能、内能与机械功',
      equation: '放热反应 ΔH < 0',
      coreConclusion: '反应生成气体并放热时，气体膨胀可以对外做功。图中只展示部分气体分子。',
      microTheory: '判断净热效应，要比较所有反应物与产物的能量。断开化学键需要吸收能量，形成新键释放能量。',
      examAndApp: '反应焓与反应速率是两个问题。这里只作历史说明，切勿尝试复现。'
    },
    {
      era: '19 世纪 · 1867 年',
      title: '诺贝尔与工程风险管理',
      moleculeName: '从技术发明到公共责任',
      shapeLabel: '工程风险概念模型',
      bondMetric: '热效应与反应速率须区分',
      hybridNote: '危险性与风险控制',
      equation: '技术效益与社会风险须共同评估',
      coreConclusion: '诺贝尔在 1867 年取得达纳炸药的相关专利。这段历史涉及硝酸酯。图中的同心环表示风险管理层次，不代表分子结构。',
      microTheory: '材料对外界扰动的敏感程度与反应焓是不同的物理量。改善工程管理也不能消除材料本身的危险性。',
      examAndApp: '工程技术改变了基础设施建设，也带来公共安全问题。由谁评估风险，谁承担后果？'
    },
    {
      era: '20 世纪初（1909–1913）',
      title: '哈伯-博施法 · 从原料危机到养活世界',
      moleculeName: 'N₂ + 3H₂ ⇌ 2NH₃（Fe 铁触媒）',
      shapeLabel: '直线型叁键 → 三角锥形 107°',
      bondMetric: '逆向打断 946 kJ/mol N≡N',
      hybridNote: '铁触媒表面吸附降低活化能',
      equation: 'N₂ + 3H₂ ⇌ 2NH₃（高温、高压、铁触媒）',
      coreConclusion: '一战前天然硝石枯竭促使化学家攻克了将空气中惰性 N₂ 直接固定为 NH₃ 的难题。这一突破既体现了科学的双刃剑，更最终成为全球农业氮肥的支柱。',
      microTheory: '与高能分子释放 N₂ 相反，合成氨是逆向打断极强 N≡N 叁键（946 kJ/mol），依靠铁触媒（Fe）表面晶格吸附活化 N₂ 与 H₂，大幅降低反应活化能，使工业规模生产成为可能。',
      examAndApp: '人文思考：今天全球约半数人口的粮食依赖合成氨工业提供的氮肥，深刻体现了绿色化学与和平利用科技的力量。'
    },
    {
      era: '20 世纪后期',
      title: '早期汽车气囊与乘员保护',
      moleculeName: '气体充填与缓冲',
      shapeLabel: '叠氮根呈直线形',
      bondMetric: '氮气分子含三键',
      hybridNote: '传感与缓冲系统',
      equation: '气体充入气囊，缓冲时间延长',
      coreConclusion: '部分早期气囊采用含叠氮化钠的产气系统。图中只示意气囊充气，不代表所有现代车型的设计。',
      microTheory: '碰撞时，充气及随后的受控排气能延长乘员减速时间。在动量变化相同的情况下，平均作用力随时间增加而减小。',
      examAndApp: '产气材料具有危险性。不要拆卸或尝试触发气囊，旧件应由专业人员处置。'
    }
  ];

  ChemLab.ElementsData = {
    CATEGORIES,
    ELEMENT_FAMILIES,
    N_HISTORY_STAGES
  };
})(window);
