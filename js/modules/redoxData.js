(function (global) {
  'use strict';

  const ChemLab = (global.ChemLab = global.ChemLab || {});

  const REACTIONS = {
    cl2_oh: {
      id: 'cl2_oh',
      kind: 'disproportionation',
      title: 'Cl₂ 与碱溶液反应',
      hasTemp: true,
      element: 'Cl',
      getVariant(temp) {
        if (temp < 60) {
          return {
            tag: '冷、稀碱条件 · 歧化示意',
            equation: 'Cl₂ + 2OH⁻ = Cl⁻ + ClO⁻ + H₂O',
            ratio: '氧化剂 : 还原剂 = 1 : 1',
            electrons: '每 1 mol Cl₂ 转移 1 mol 电子',
            valences: [1, 0, -1],
            nodes: [
              { label: 'Cl₂', v: 0, x: 0.25, role: 'start' },
              { label: 'ClO⁻', v: 1, x: 0.78, role: 'ox' },
              { label: 'Cl⁻', v: -1, x: 0.78, role: 'red' }
            ],
            arrows: [
              { from: 0, to: 1, text: '失 e⁻ ×1', color: '#f59e0b' },
              { from: 0, to: 2, text: '得 e⁻ ×1', color: '#38bdf8' }
            ],
            reactants: [
              { sym: 'Cl', lbl: 'Cl (0)', pos: [-0.9, 0, 0] },
              { sym: 'Cl', lbl: 'Cl (0)', pos: [0.9, 0, 0] }
            ],
            products: [
              { sym: 'Cl', lbl: 'Cl (−1)', pos: [-2.2, 0.0, 0] },
              { sym: 'Cl', lbl: 'Cl (+1)', pos: [2.1, 0.0, 0], withO: 1 }
            ],
            note: '冷、稀碱条件下 Cl₂ 发生典型歧化反应：一半氯原子升价为 +1（次氯酸根，具漂白性），一半降价为 −1（氯离子）。'
          };
        }
        return {
          tag: '热、浓碱条件 · 歧化示意',
          equation: '3Cl₂ + 6OH⁻ = 5Cl⁻ + ClO₃⁻ + 3H₂O',
          ratio: '氧化剂 : 还原剂 = 5 : 1',
          electrons: '每 3 mol Cl₂ 转移 5 mol 电子',
          valences: [5, 0, -1],
          nodes: [
            { label: 'Cl₂', v: 0, x: 0.25, role: 'start' },
            { label: 'ClO₃⁻', v: 5, x: 0.78, role: 'ox' },
            { label: '5Cl⁻', v: -1, x: 0.78, role: 'red' }
          ],
          arrows: [
            { from: 0, to: 1, text: '失 5e⁻', color: '#f59e0b' },
            { from: 0, to: 2, text: '得 5×e⁻', color: '#38bdf8' }
          ],
          reactants: [
            { sym: 'Cl', lbl: 'Cl (0)', pos: [-0.95, 0, 0] },
            { sym: 'Cl', lbl: 'Cl (0)', pos: [0.95, 0, 0] }
          ],
          products: [
            { sym: 'Cl', lbl: 'Cl (−1)', pos: [-2.3, -0.1, 0] },
            { sym: 'Cl', lbl: 'Cl (+5)', pos: [2.15, 0.1, 0], withO: 3 }
          ],
          note: '热、浓碱条件下中间产物 ClO⁻ 不稳定并进一步歧化，最终 1/6 的氯升价至 +5（ClO₃⁻），5/6 降价至 −1（Cl⁻）。'
        };
      }
    },

    no2_h2o: {
      id: 'no2_h2o',
      kind: 'disproportionation',
      title: 'NO₂ 溶于水',
      element: 'N',
      getVariant() {
        return {
          tag: '氮族经典歧化 · 工业制硝酸关键步',
          equation: '3NO₂ + H₂O = 2HNO₃ + NO',
          ratio: '氧化剂 : 还原剂 = 1 : 2',
          electrons: '每 3 mol NO₂ 转移 2 mol 电子',
          valences: [5, 4, 2],
          nodes: [
            { label: '3NO₂', v: 4, x: 0.25, role: 'start' },
            { label: '2NO₃⁻', v: 5, x: 0.78, role: 'ox' },
            { label: 'NO', v: 2, x: 0.78, role: 'red' }
          ],
          arrows: [
            { from: 0, to: 1, text: '失 2×e⁻', color: '#f59e0b' },
            { from: 0, to: 2, text: '得 2e⁻', color: '#38bdf8' }
          ],
          reactants: [
            { sym: 'N', lbl: 'N (+4)', pos: [-1.1, 0, 0], withO: 2 },
            { sym: 'N', lbl: 'N (+4)', pos: [1.1, 0, 0], withO: 2 }
          ],
          products: [
            { sym: 'N', lbl: 'N (+2)', pos: [-2.2, 0.2, 0], withO: 1 },
            { sym: 'N', lbl: 'N (+5)', pos: [2.2, -0.1, 0], withO: 3 }
          ],
          note: '处于 +4 中间价态的 N 一分为二：2 个 N 升高至 +5 生成硝酸，1 个 N 降低至 +2 生成一氧化氮。'
        };
      }
    },

    h2o2_dec: {
      id: 'h2o2_dec',
      kind: 'disproportionation',
      title: 'H₂O₂ 催化分解',
      element: 'O',
      getVariant() {
        return {
          tag: '氧族经典歧化 · 过氧键断裂',
          equation: '2H₂O₂ = 2H₂O + O₂↑（MnO₂ 催化）',
          ratio: '氧化剂 : 还原剂 = 1 : 1',
          electrons: '每 2 mol H₂O₂ 转移 2 mol 电子',
          valences: [0, -1, -2],
          nodes: [
            { label: '2H₂O₂', v: -1, x: 0.25, role: 'start' },
            { label: 'O₂↑', v: 0, x: 0.78, role: 'ox' },
            { label: '2H₂O', v: -2, x: 0.78, role: 'red' }
          ],
          arrows: [
            { from: 0, to: 1, text: '失 2e⁻', color: '#f59e0b' },
            { from: 0, to: 2, text: '得 2e⁻', color: '#38bdf8' }
          ],
          reactants: [
            { sym: 'O', lbl: 'O (−1)', pos: [-0.95, 0, 0] },
            { sym: 'O', lbl: 'O (−1)', pos: [0.95, 0, 0] }
          ],
          products: [
            { sym: 'O', lbl: 'O (−2)', pos: [-2.2, -0.2, 0] },
            { sym: 'O', lbl: 'O (0)', pos: [2.2, 0.5, 0], withO: 1 }
          ],
          note: '过氧化氢中的 −1 价氧极不稳定，MnO₂ 催化加速自身氧化还原，一半生成 −2 价 H₂O，一半升至 0 价 O₂ 气体逸出。'
        };
      }
    },

    cl_comprop_84: {
      id: 'cl_comprop_84',
      kind: 'comproportionation',
      title: '安全警示 · 含氯消毒剂严禁与酸性清洁剂混用',
      element: 'Cl',
      getVariant() {
        return {
          tag: '危险混用归中 · 只靠拢不交叉',
          equation: 'ClO⁻ + Cl⁻ + 2H⁺ = Cl₂↑ + H₂O',
          ratio: '氧化剂 : 还原剂 = 1 : 1',
          electrons: '每 1 mol Cl₂ 转移 1 mol 电子',
          valences: [1, 0, -1],
          nodes: [
            { label: 'ClO⁻', v: 1, x: 0.24, role: 'ox' },
            { label: 'Cl⁻', v: -1, x: 0.24, role: 'red' },
            { label: 'Cl₂↑', v: 0, x: 0.78, role: 'mid' }
          ],
          arrows: [
            { from: 0, to: 2, text: '得 e⁻', color: '#38bdf8' },
            { from: 1, to: 2, text: '失 e⁻', color: '#f59e0b' }
          ],
          crossWarning: {
            from1: 0, to1: 1, from2: 1, to2: 0,
            text: '严禁交叉 (+1↛−1, −1↛+1)'
          },
          reactants: [
            { sym: 'Cl', lbl: 'Cl (−1)', pos: [-2.2, 0, 0] },
            { sym: 'Cl', lbl: 'Cl (+1)', pos: [2.2, 0, 0], withO: 1 }
          ],
          products: [
            { sym: 'Cl', lbl: 'Cl (0)', pos: [-0.85, 0.35, 0] },
            { sym: 'Cl', lbl: 'Cl (0)', pos: [0.85, 0.35, 0] }
          ],
          note: '生活中绝对禁止混用 84 消毒液（NaClO）与洁厕灵（HCl）：酸性条件下 +1 与 −1 价氯迅速归中至 0 价，释放剧毒黄绿色 Cl₂！'
        };
      }
    },

    clo3_cl: {
      id: 'clo3_cl',
      kind: 'comproportionation',
      title: 'ClO₃⁻ + Cl⁻ 酸性归中',
      element: 'Cl',
      getVariant() {
        return {
          tag: '高频高考归中 · 电子守恒 1:5',
          equation: 'ClO₃⁻ + 5Cl⁻ + 6H⁺ = 3Cl₂↑ + 3H₂O',
          ratio: '氧化剂 : 还原剂 = 1 : 5',
          electrons: '每 3 mol Cl₂ 转移 5 mol 电子',
          valences: [5, 0, -1],
          nodes: [
            { label: 'ClO₃⁻', v: 5, x: 0.24, role: 'ox' },
            { label: '5Cl⁻', v: -1, x: 0.24, role: 'red' },
            { label: '3Cl₂↑', v: 0, x: 0.78, role: 'mid' }
          ],
          arrows: [
            { from: 0, to: 2, text: '得 5e⁻', color: '#38bdf8' },
            { from: 1, to: 2, text: '失 5×e⁻', color: '#f59e0b' }
          ],
          crossWarning: {
            from1: 0, to1: 1, from2: 1, to2: 0,
            text: '只靠拢、不交叉'
          },
          reactants: [
            { sym: 'Cl', lbl: 'Cl (−1)', pos: [-2.3, 0, 0] },
            { sym: 'Cl', lbl: 'Cl (+5)', pos: [2.2, 0, 0], withO: 3 }
          ],
          products: [
            { sym: 'Cl', lbl: 'Cl (0)', pos: [-0.88, 0.35, 0] },
            { sym: 'Cl', lbl: 'Cl (0)', pos: [0.88, 0.35, 0] }
          ],
          note: '高价 +5 与低价 −1 遵循本例的价态归中关系，在中间 0 价 Cl₂ 汇合；因 5→0 降 5 价、−1→0 升 1 价，故计量比为 1:5。'
        };
      }
    },

    nh3_no: {
      id: 'nh3_no',
      kind: 'comproportionation',
      title: 'NH₃ + NO 尾气脱硝',
      element: 'N',
      getVariant() {
        return {
          tag: '绿色环保归中 · SCR 催化脱硝',
          equation: '4NH₃ + 6NO = 5N₂ + 6H₂O（催化剂）',
          ratio: '氧化剂(NO) : 还原剂(NH₃) = 3 : 2',
          electrons: '每 5 mol N₂ 转移 12 mol 电子',
          valences: [2, 0, -3],
          nodes: [
            { label: '6NO', v: 2, x: 0.24, role: 'ox' },
            { label: '4NH₃', v: -3, x: 0.24, role: 'red' },
            { label: '5N₂', v: 0, x: 0.78, role: 'mid' }
          ],
          arrows: [
            { from: 0, to: 2, text: '得 12e⁻', color: '#38bdf8' },
            { from: 1, to: 2, text: '失 12e⁻', color: '#f59e0b' }
          ],
          crossWarning: {
            from1: 0, to1: 1, from2: 1, to2: 0,
            text: '严禁交叉 (+2↛−3)'
          },
          reactants: [
            { sym: 'N', lbl: 'N (−3)', pos: [-2.2, 0, 0] },
            { sym: 'N', lbl: 'N (+2)', pos: [2.2, 0, 0], withO: 1 }
          ],
          products: [
            { sym: 'N', lbl: 'N (0)', pos: [-0.82, 0.35, 0] },
            { sym: 'N', lbl: 'N (0)', pos: [0.82, 0.35, 0] }
          ],
          note: '利用 −3 价 NH₃ 与 +2 价 NO 发生归中反应，转化为无害的 0 价 N₂ 与 H₂O，是燃煤电厂与汽车尾气净化的核心化学原理。'
        };
      }
    }
  };

  ChemLab.RedoxData = { REACTIONS };
})(window);
