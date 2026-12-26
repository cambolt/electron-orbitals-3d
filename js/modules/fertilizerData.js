(function (global) {
  'use strict';

  const ChemLab = (global.ChemLab = global.ChemLab || {});

  const SUB_MODES = [
    { id: 'organic', label: '农耕与矿肥' },
    { id: 'synthetic', label: '合成氮磷钾' },
    { id: 'impact', label: '人口与平衡' }
  ];

  const ORGANIC_STAGES = {
    compost: {
      id: 'compost',
      tabLabel: '农家有机肥',
      era: '约公元前 3000 年–18 世纪',
      title: '古代农家有机肥 · 尿素矿化',
      subtitle: '堆肥与人畜粪尿中的尿素经脲酶水解转为可吸收 NH₄⁺',
      moleculeLabel: 'CO(NH₂)₂ → 2NH₄⁺ + CO₃²⁻',
      shape: '平面 sp² → 正四面体 + 平面三角',
      angle: '120° → 109.5°',
      feature: '缓效 · 改善土壤团粒结构',
      equation: 'CO(NH₂)₂ + 2H₂O ⟶ 2NH₄⁺ + CO₃²⁻（土壤脲酶催化）',
      dockLabel: '矿化进度',
      playLabel: '演示矿化',
      legend: [
        { color: '#334155', label: 'C 碳原子' },
        { color: '#3b82f6', label: 'N 氮原子' },
        { color: '#ef4444', label: 'O 氧原子' },
        { color: '#2dd4bf', label: '脲酶光环' }
      ],
      teach: {
        coreConclusion: '有机肥中的氮主要以尿素、蛋白质等有机态存在，植物根系通常无法直接大量吸收，必须依靠土壤微生物与脲酶将其矿化为 NH₄⁺ / NO₃⁻ 等无机离子。',
        microTheory: '尿素 CO(NH₂)₂ 中心碳采取 sp² 杂化（平面构型，键角约 120°），水解断裂两条 C–N 键后生成两分子正四面体 NH₄⁺（键角 109.5°）和平面三角形 CO₃²⁻（120°）。',
        examAndApp: '农谚“施粪肥培土”的化学本质：有机质缓慢释放养分不易烧苗，且腐殖质能提升土壤保水保肥能力，但养分含量低（往往 < 2%），难以独立支撑工业化高密度人口。'
      },
      bridge: {
        label: '衔接专题：查看 NH₄⁺ 铵盐水解与平衡',
        topic: 'acidbase',
        options: { subMode: 'hydrolysis', saltId: 'NH4Cl' }
      }
    },
    ash: {
      id: 'ash',
      tabLabel: '草木灰钾肥',
      era: '中国秦汉–19 世纪',
      title: '古代草木灰 · 早期无机钾肥',
      subtitle: '燃烧秸秆柴草留下的 K₂CO₃ 水解显碱性',
      moleculeLabel: 'K₂CO₃（含平面三角 CO₃²⁻）',
      shape: '平面三角形（CO₃²⁻ + 2K⁺）',
      angle: '120°（离域 π 键 Π₄⁶）',
      feature: '碱性无机钾肥 · 忌混施铵盐',
      equation: 'CO₃²⁻ + H₂O ⇌ HCO₃⁻ + OH⁻（混施铵盐放出 NH₃↑）',
      dockLabel: '遇水/混施',
      playLabel: '演示混施',
      legend: [
        { color: '#a855f7', label: 'K⁺ 钾离子' },
        { color: '#334155', label: 'C 碳原子' },
        { color: '#ef4444', label: 'O 氧原子' },
        { color: '#2dd4bf', label: '离域 π / NH₃' }
      ],
      teach: {
        coreConclusion: '草木灰是人类最早大规模使用的无机钾肥，核心成分为 K₂CO₃；因 CO₃²⁻ 水解显明显碱性，绝不能与铵态氮肥（如 NH₄Cl、NH₄HCO₃）混合施用。',
        microTheory: 'CO₃²⁻ 中中心 C 采取 sp² 杂化，4 个原子共面且键角 120°，剩余 p 轨道形成 4 中心 6 电子离域大 π 键 Π₄⁶。当遇水并接近 NH₄⁺ 时，水解产生的 OH⁻ 夺取质子释放出 NH₃↑ 导致氮素挥发流失。',
        examAndApp: '高频考点：草木灰（K₂CO₃）属于生理碱性肥料，可中和酸性土壤，但若与粪尿或硫铵混施会发生双水解/酸碱中和放出氨气，显著降低肥效。'
      },
      bridge: {
        label: '衔接专题：铵盐水解与草木灰混施反应',
        topic: 'acidbase',
        options: { subMode: 'hydrolysis', saltId: 'NH4Cl' }
      }
    },
    guano_nitrate: {
      id: 'guano_nitrate',
      tabLabel: '鸟粪与硝石',
      era: '1840–1900s',
      title: '秘鲁鸟粪与智利硝石 · 矿质革命',
      subtitle: '1840 年李比希确立矿质营养学说，开启天然矿肥贸易',
      moleculeLabel: 'NaNO₃ + PO₄³⁻ 矿质双核',
      shape: 'NO₃⁻ 平面三角 + PO₄³⁻ 正四面体',
      angle: '120° / 109.5°',
      feature: '天然高浓度 N/P · 资源有限',
      equation: '1840 李比希矿质营养学说 · 1842 劳斯制得过磷酸钙',
      dockLabel: '离域/配位视角',
      playLabel: '演示对比',
      legend: [
        { color: '#3b82f6', label: 'N 氮原子' },
        { color: '#f97316', label: 'P 磷原子' },
        { color: '#ef4444', label: 'O 氧原子' },
        { color: '#a855f7', label: 'Na⁺ 阳离子' }
      ],
      teach: {
        coreConclusion: '1840 年德国化学家李比希提出矿质营养学说，揭示作物吸收的是无机离子（如 NO₃⁻、PO₄³⁻、K⁺）而非神秘“腐殖质生命力”，掀起了全球争夺鸟粪岛与智利硝石矿的浪潮。',
        microTheory: '左侧智利硝石中的 NO₃⁻ 呈平面三角形（120°，含 Π₄⁶ 离域 π 键），易溶于水直接被根系吸收；右侧鸟粪/磷矿石中的 PO₄³⁻ 呈高度对称正四面体（109.5°），但常与 Ca²⁺ 难溶沉淀而需进一步酸化活化。',
        examAndApp: '历史转折：19 世纪末英国化学家克鲁克斯警告“智利硝石即将枯竭，人类面临饥荒危机”，直接催生了 20 世纪初哈伯-博施人工合成氨革命。'
      },
      bridge: {
        label: '呼应专题：查看 NO₃⁻ 离域 π 键与氮族史',
        topic: 'elements',
        options: { family: 'N', speciesId: 'N_energy_history' }
      }
    }
  };

  const ORGANIC_ORDER = ['compost', 'ash', 'guano_nitrate'];

  const SYNTHETIC_TYPES = {
    N: {
      id: 'N',
      tabLabel: '氮肥 N',
      title: '合成氮肥 · 哈伯法到尿素',
      subtitle: '打断极稳 N≡N（946 kJ/mol）再缩合为 46.7% 高氮尿素',
      formula: 'NH₃ → CO(NH₂)₂（46.7% N）',
      shape: '直线叁键 → 三角锥 → 平面 sp²',
      angle: '180° → 107° → 120°',
      role: '氮长叶：合成叶绿素与蛋白质',
      equation: 'N₂ + 3H₂ ⇌ 2NH₃ ； 2NH₃ + CO₂ ⟶ CO(NH₂)₂ + H₂O',
      dockLabel: '合成路径',
      playLabel: '演示合成',
      legend: [
        { color: '#3b82f6', label: 'N 氮原子' },
        { color: '#e2e8f0', label: 'H 氢原子' },
        { color: '#334155', label: 'C 碳原子' },
        { color: '#94a3b8', label: 'Fe 铁触媒' }
      ],
      teach: {
        coreConclusion: '哈伯-博施法（1909–1913）首次在工业规模把空气中占 78% 的惰性 N₂ 固定为 NH₃，进一步与 CO₂ 缩合制得含氮量高达 46.7% 的固体氮肥尿素。',
        microTheory: '铁触媒表面晶格吸附 N₂ 与 H₂ 并削弱极其坚固的 N≡N 叁键（946 kJ/mol），重组为三角锥形 NH₃（107°）；随后两分子 NH₃ 与直线型 CO₂ 脱水缩合生成平面稳定尿素 CO(NH₂)₂。',
        examAndApp: '易错点：尿素属于中性有机氮肥，几乎不含氯离子或多余酸根，肥效高且对土壤酸碱性影响极小；而工业合成氨消耗全球约 1%–2% 的能源，绿氨合成是当代碳中和前沿。'
      },
      bridge: {
        label: '呼应专题：含氮高能分子与哈伯-博施科学史',
        topic: 'elements',
        options: { family: 'N', speciesId: 'N_energy_history' }
      }
    },
    P: {
      id: 'P',
      tabLabel: '磷肥 P',
      title: '合成磷肥 · 过磷酸钙酸化',
      subtitle: '硫酸将难溶 Ca₃(PO₄)₂ 转化为水溶性 H₂PO₄⁻',
      formula: 'Ca(H₂PO₄)₂（过磷酸钙有效成分）',
      shape: 'PO₄³⁻ / H₂PO₄⁻ 均为正四面体',
      angle: '109.5°（P 中心 sp³）',
      role: '磷壮根果：合成 ATP、DNA 与磷脂',
      equation: 'Ca₃(PO₄)₂ + 2H₂SO₄ = Ca(H₂PO₄)₂ + 2CaSO₄',
      dockLabel: '硫酸酸化度',
      playLabel: '演示酸化',
      legend: [
        { color: '#f97316', label: 'P 磷原子' },
        { color: '#ef4444', label: 'O 氧原子' },
        { color: '#84cc16', label: 'Ca²⁺ 钙离子' },
        { color: '#e2e8f0', label: 'H⁺ 质子' }
      ],
      teach: {
        coreConclusion: '1842 年英国劳斯用硫酸处理骨粉与磷矿石，制得人类第一种工业化肥“过磷酸钙”，其核心突破是把难溶磷矿转化为植物易吸收的水溶性 H₂PO₄⁻。',
        microTheory: 'PO₄³⁻ 带有 −3 高负电荷，与 Ca²⁺ 晶格能巨大而几乎不溶于水；硫酸提供的 H⁺ 将两个 O⁻ 质子化生成 −1 价的 H₂PO₄⁻，静电引力骤降，溶解度大幅提高。',
        examAndApp: '常见误区：磷矿粉 Ca₃(PO₄)₂ 不能直接大量作追肥，必须在酸性土壤或经工业酸化（过磷酸钙、重过磷酸钙）后使用；过量施磷易在土壤中重新固定或随径流引起水体富营养化。'
      },
      bridge: {
        label: '呼应专题：白磷 P₄ 与红磷晶体结构',
        topic: 'csip',
        options: { subMode: 'phosphorus' }
      }
    },
    K: {
      id: 'K',
      tabLabel: '钾肥 K',
      title: '钾肥 · 盐湖提钾 KCl 与水合',
      subtitle: '立方离子晶胞解离为定向水合 K⁺，增强茎秆抗倒伏',
      formula: '商品 KCl / K₂SO₄（约 60% / 50% K₂O 当量）',
      shape: '面心立方晶格 → 水合配位离子',
      angle: '90°（晶格）/ 定向偶极水合',
      role: '钾健茎抗倒：调节气孔与酶活性',
      equation: 'KCl(s) ⟶ K⁺(aq) + Cl⁻(aq)（水分子 O 端朝向 K⁺）',
      dockLabel: '溶解与水合',
      playLabel: '演示溶解',
      legend: [
        { color: '#a855f7', label: 'K⁺ 钾离子' },
        { color: '#22c55e', label: 'Cl⁻ 氯离子' },
        { color: '#ef4444', label: 'H₂O 氧端' },
        { color: '#e2e8f0', label: 'H₂O 氢端' }
      ],
      teach: {
        coreConclusion: '现代钾肥主要来自古代干涸海洋蒸发岩钾矿与盐湖卤水（如青海察尔汗盐湖），代表产品为氯化钾 KCl 与硫酸钾 K₂SO₄。',
        microTheory: 'KCl 晶体由 K⁺ 与 Cl⁻ 按 1:1 交替排布构成稳固离子晶格；遇水后极性水分子的负电性 O 端定向包围拉出 K⁺，正电性 H 端包围 Cl⁻，破坏晶格形成自由水合离子被根系吸收。',
        examAndApp: '农艺常识：烟草、马铃薯、葡萄、茶树等属于“忌氯作物”，过量 Cl⁻ 会影响品质与糖分积累，生产中需改用硫酸钾 K₂SO₄ 或硝酸钾 KNO₃。'
      },
      bridge: {
        label: '衔接专题：查看 IA 碱金属 Li/Na/K 递变规律',
        topic: 'metals',
        options: { subMode: 'alkali', alkaliId: 'K' }
      }
    },
    NPK: {
      id: 'NPK',
      tabLabel: '复合控释肥',
      title: '现代复合肥与缓控释包膜',
      subtitle: 'KH₂PO₄ / KNO₃ / NH₄H₂PO₄ 协同与高分子微胶囊缓释',
      formula: 'KH₂PO₄（总养分 86.8% P₂O₅+K₂O）',
      shape: '多离子同台 + 半透明控释微囊',
      angle: '约 109.5° / 120°（理想几何）',
      role: '精准长效：提升利用率、减排防污染',
      equation: '控释膜孔隙调节养分释放，示意离子包括 NH₄⁺、NO₃⁻、H₂PO₄⁻、K⁺',
      dockLabel: '释放周期',
      playLabel: '演示缓释',
      legend: [
        { color: '#3b82f6', label: 'NH₄⁺/NO₃⁻' },
        { color: '#f97316', label: 'H₂PO₄⁻' },
        { color: '#a855f7', label: 'K⁺' },
        { color: '#2dd4bf', label: '控释包膜' }
      ],
      teach: {
        coreConclusion: '现代农业从单一施肥升级为二元/三元复合肥（如磷酸二氢钾 KH₂PO₄、硝酸钾 KNO₃、磷酸二氢铵 NH₄H₂PO₄）与高分子包膜缓控释肥。',
        microTheory: '包膜可延缓离子进入土壤溶液的过程。释放速率与膜材料、温度和水分等条件有关。图中同时展示多种离子，数量不表示配比。',
        examAndApp: '养分标示采用 N、P₂O₅、K₂O 当量。纯 KH₂PO₄ 折合约 52.15% P₂O₅ 和 34.61% K₂O，不含氮。'
      },
      bridge: {
        label: '呼应专题：含氮高能分子与哈伯-博施科学史',
        topic: 'elements',
        options: { family: 'N', speciesId: 'N_energy_history' }
      }
    }
  };

  const SYNTH_ORDER = ['N', 'P', 'K', 'NPK'];

  const IMPACT_PRESETS = {
    balanced: {
      id: 'balanced',
      tabLabel: '均衡施肥',
      title: '李比希木桶律 · 均衡精准施肥',
      subtitle: 'N / P / K 协同充足，叶片翠绿、根系强健、水体清澈',
      statusLabel: '均衡供给示例',
      nLevel: 0.85,
      pLevel: 0.85,
      kLevel: 0.85,
      plantScale: 1.0,
      leafColor: 0x22c55e,
      leafEmissive: 0x14532d,
      algaeAlpha: 0.0,
      equation: '最短缺的必需养分可能成为产量限制因素',
      teach: {
        coreConclusion: '李比希最低养分律（木桶定律）指出：作物产量不由总量最多的养分决定，而受制于最稀缺的那一种必需元素；均衡精准施肥才能实现高产且低污染。',
        microTheory: 'N 构成叶绿素与酶蛋白，P 驱动 ATP 能量传递与细胞分裂，K 调节细胞渗透压与糖分转运。三者以合理比例协同供应，光合速率与抗逆性达到最佳平衡。',
        examAndApp: '合成氨改变了氮肥供应。作物单产还受品种、灌溉、气候和管理方式影响，不能从人口曲线推断单一因果。'
      }
    },
    low_N: {
      id: 'low_N',
      tabLabel: '缺氮发黄',
      title: '缺氮胁迫 · 叶绿素合成受阻',
      subtitle: '植株矮小瘦弱、老叶率先萎黄（木桶短板：N）',
      statusLabel: '短板：N 严重不足',
      nLevel: 0.22,
      pLevel: 0.80,
      kLevel: 0.80,
      plantScale: 0.66,
      leafColor: 0xeab308,
      leafEmissive: 0x713f12,
      algaeAlpha: 0.0,
      equation: '缺 N → 氨基酸 / 叶绿素(C₅₅H₇₂O₅N₄Mg)合成下降 → 黄化减产',
      teach: {
        coreConclusion: '氮是叶绿素分子中心大环与蛋白质的关键组成元素。即便土壤磷、钾再丰富，只要缺氮，叶片就会泛黄、生长明显停滞。',
        microTheory: '叶绿素卟啉环中心配位 4 个 N 原子，植物体内氮具有一定再移动性，因此缺氮时老叶中的蛋白质先分解转运向幼嫩部位，表现为老叶先发黄。',
        examAndApp: '识别口诀：“氮长叶，缺氮叶黄株瘦小”。补充适量尿素或硝酸铵后，通常一周左右新叶即可恢复翠绿。'
      }
    },
    low_P: {
      id: 'low_P',
      tabLabel: '缺磷弱根',
      title: '缺磷胁迫 · 能量代谢与根系受限',
      subtitle: '根系发育迟缓、叶片暗绿偏紫（木桶短板：P）',
      statusLabel: '短板：P 严重不足',
      nLevel: 0.80,
      pLevel: 0.20,
      kLevel: 0.80,
      plantScale: 0.62,
      leafColor: 0x6b7280,
      leafEmissive: 0x581c87,
      algaeAlpha: 0.0,
      equation: '缺 P → ATP / 核酸 / 磷脂受限 → 根弱迟熟、花果稀少',
      teach: {
        coreConclusion: '磷是生命能量货币 ATP、遗传物质 DNA/RNA 与细胞膜磷脂的骨架元素。缺磷时植株矮小、根系稀疏，叶片常因花青素积累而呈暗紫红色。',
        microTheory: 'PO₄³⁻ 在土壤中极易被 Ca²⁺、Fe³⁺ 或 Al³⁺ 沉淀固定，扩散速率极慢；因此磷肥多作基肥集中在根系附近施用，而非简单撒施地表。',
        examAndApp: '识别口诀：“磷壮根果，缺磷株矮叶暗紫”。过磷酸钙与磷酸二氢钾是常用的补磷途径。'
      }
    },
    excess: {
      id: 'excess',
      tabLabel: '过量富营养化',
      title: '过量施肥警示 · 水体富营养化',
      subtitle: '多余 NO₃⁻ / H₂PO₄⁻ 淋失入河湖，引发藻华与生态失衡',
      statusLabel: '警告：过量淋失与水华',
      nLevel: 1.0,
      pLevel: 1.0,
      kLevel: 0.95,
      plantScale: 0.86,
      leafColor: 0x16a34a,
      leafEmissive: 0x052e16,
      algaeAlpha: 0.88,
      equation: '过量 N/P 随雨水淋失 ⟶ 蓝藻暴发 ⟶ 溶氧骤降（富营养化）',
      teach: {
        coreConclusion: '化肥并非“越多越好”。过量施肥可能造成盐害和养分流失。氮、磷进入水体后，在适宜条件下可能促使藻类大量繁殖。',
        microTheory: 'NO₃⁻ 带负电不易被带负电的土壤胶体吸附，雨水极易将其冲刷入地下水或河流；当水体中总氮、总磷浓度突破阈值时，浮游藻类暴增并在死亡分解时耗尽水中溶解氧，导致鱼虾缺氧死亡。',
        examAndApp: '现代方案：推行测土配方、滴灌水肥一体化、高分子缓控释包膜与农家有机肥协同，兼顾粮食安全与绿水青山。'
      }
    }
  };

  const IMPACT_ORDER = ['balanced', 'low_N', 'low_P', 'excess'];

  // 2D 图表 1：农耕史单产相对指数（1800 年设为基准 100）
  const HISTORY_YIELD_SERIES = [
    { label: '公元1000', era: '农家肥', index: 65, popB: 3.1, color: '#64748b' },
    { label: '1800', era: '传统农耕', index: 100, popB: 9.8, color: '#94a3b8' },
    { label: '1860', era: '鸟粪/硝石', index: 128, popB: 13.0, color: '#a855f7' },
    { label: '1913', era: '哈伯法诞生', index: 155, popB: 17.8, color: '#f59e0b' },
    { label: '1960', era: '绿色革命', index: 260, popB: 30.3, color: '#38bdf8' },
    { label: '2000', era: '现代NPK', index: 470, popB: 61.4, color: '#2dd4bf' },
    { label: '2025', era: '控释精准肥', index: 560, popB: 82.0, color: '#22c55e' }
  ];

  // 2D 图表 2：常见化肥有效养分质量分数 (%) 对比
  const NUTRIENT_CONTENT_BARS = [
    { label: 'KH₂PO₄', note: 'P₂O₅ 当量', val: 52.15, max: 100, cat: 'NPK', color: '#f97316' },
    { label: 'KH₂PO₄', note: 'K₂O 当量', val: 34.61, max: 100, cat: 'NPK', color: '#a855f7' },
    { label: 'KCl', note: 'K₂O 当量', val: 60.0, max: 100, cat: 'K', color: '#a855f7' },
    { label: 'CO(NH₂)₂', note: '含 N 量', val: 46.7, max: 100, cat: 'N', color: '#38bdf8' },
    { label: 'NH₄NO₃', note: '含 N 量', val: 35.0, max: 100, cat: 'N', color: '#60a5fa' },
    { label: 'NH₄Cl', note: '含 N 量', val: 26.2, max: 100, cat: 'N', color: '#818cf8' },
    { label: '(NH₄)₂SO₄', note: '含 N 量', val: 21.2, max: 100, cat: 'N', color: '#94a3b8' },
    { label: '过磷酸钙', note: '有效 P₂O₅', val: 18.0, max: 100, cat: 'P', color: '#f97316' }
  ];

  // 2D 图表 3：1900–2025 全球人口与合成氨养活人口（亿）
  const POPULATION_HABER_SERIES = [
    { year: 1900, total: 16.5, noHaber: 16.5 },
    { year: 1920, total: 18.6, noHaber: 18.2 },
    { year: 1940, total: 23.0, noHaber: 21.4 },
    { year: 1960, total: 30.3, noHaber: 24.8 },
    { year: 1980, total: 44.5, noHaber: 29.8 },
    { year: 2000, total: 61.4, noHaber: 35.6 },
    { year: 2025, total: 82.0, noHaber: 41.8 }
  ];

  ChemLab.FertilizerData = {
    SUB_MODES,
    ORGANIC_STAGES,
    ORGANIC_ORDER,
    SYNTHETIC_TYPES,
    SYNTH_ORDER,
    IMPACT_PRESETS,
    IMPACT_ORDER,
    HISTORY_YIELD_SERIES,
    NUTRIENT_CONTENT_BARS,
    POPULATION_HABER_SERIES
  };
})(window);
