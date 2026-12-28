# Clock Lab · 时钟问题处理台

面向时钟芯片现场排障、相位噪声分析与差分链路仿真的纯前端开源工具集。所有计算与数据存储均在本地浏览器完成，无需后端数据库。

在线体验（GitHub Pages）：<https://taotaosihao.github.io/clock-lab/>

## 核心模块

1. **问题诊断与问题单（`diagnose.html`）**
   - 覆盖五大常见现场问题：抖动/相噪超标、无输出、启动慢/启动失败、幅度/波形异常、偶发掉时钟/掉链路。
   - 自动解析完整料号与实测 CSV（相噪曲线、差分波形、上电/长时供电-使能-时钟记录），按固定规则给出排查结论、依据、验证步骤与缺项清单。
   - **内嵌波形反推电路板**：导入差分波形后自动在 Web Worker 中反推接收端端接阻值、两路走线时差与芯片输出幅度，绘制 SVG 板图定位异常，并支持在浏览器内一键“试改”对比预测波形。
   - 支持一键生成三类 Markdown 文档（向客户要资料、给客户的答复、给原厂的升级单）及本地浏览器问题单导出/导入。
2. **相噪分析 Studio（`pn-studio.html`）**
   - 支持实测相噪与杂散分离、自定义滤波器/系统传递函数、混叠折叠计算、各频段方差贡献、PCIe Gen 1–6 参考时钟滤波组合评估、阿伦偏差及 PDF/CSV 报告导出。
3. **时钟仿真台（`msd-clock-lab.html`）**
   - 内置相噪评估、相噪曲线对比、时域 TIE/周期抖动、基于 ngspice (WebAssembly) 的差分电路仿真与 KiCad 模板、输出与散热、上电时序、抖动清除、链路预算及 FMCW 扫频仿真。

## 本地构建与运行

依赖：Python 3（构建与静态服务）、Node.js（可选，仅用于运行单元测试）。

```sh
# 1. 构建静态站点到 ./site
sh deploy/site.sh

# 2. 启动本地服务（默认 http://localhost:8090）
python3 deploy/serve.py ./site 8090
```

## 仿真结果能说明什么

- 内置库共有 85 条数字化相噪曲线，来自 MS1130、MS1150、MS1300、MS4000 和 MS4022 的公开图。图中的尖峰宽度受像素限制。仿真台 CSV 第二列用于显示，第三列用于积分。校准目标是每张图上的 12 kHz–20 MHz RMS 抖动打印值。与打印值的残差只能检查校准一致性，不能证明单根杂散的功率、其他积分带宽或真实样片的精度。
- 逐个移除内部载波频点，再用两侧曲线插值预测标准频带抖动。当前库的平均绝对相对误差和最大值分别为 MS1130 的 4.84% 和 15.71%（36 点），MS1150 的 2.45% 和 9.99%（35 点）。这组误差不适用于跨型号借用、射频换算或温度、样片分布模拟。
- 时域页按 `fc/N` 到 `fc/2` 的频带逐格积分，低于 1 kHz 的部分按 −30 dB/十倍频外推，36 MHz 以上沿用底噪。周期抖动和相邻周期抖动分别对频格功率施加一阶和二阶差分权重。理论 RMS 与单次合成的统计值应分开看。单边带相噪转抖动公式可参阅 [ADI MT-008](https://www.analog.com/media/en/training-seminars/tutorials/mt-008.pdf)。
- 仿真台导出的相噪数据可在 Studio 复算，差分波形可回到差分电路页对比。诊断页会排除能识别的仿真导出。去掉文件头、只保留数字后，工具无法确认来源。
- PCIe 折叠上限采用 200 MHz，参考 [TI SNAA386 第 3.5 节](https://www.ti.com/lit/an/snaa386/snaa386.pdf)。本工具对仿真、数字化曲线和未覆盖 10 kHz–200 MHz 的数据仅标估算。Gen 1 峰峰值换算和 Gen 2–4 组合选择含假设，结果仅供工程筛查。

## 运行测试

```sh
node test-simulation.js
node test.js
node test-studio.js
node test-studio2.js
node test-fixes.js
node spice/run.js wasm
node test-diag.js
node test-twin.js
node test-power.js
```

`test-simulation.js` 复算曲线、插值误差、解析谱积分、FFT 合成和 CSV 往返。`research/fig43.json` 是 SiTime Studio 手册 Rev 1.0 图 4.3 的数字化曲线，已去除混叠。该组测试比较统一缩放后的结果，Gen 1 约 1.6 ps 与图示 1 ps 仍有差异。`research/rise-times.json` 记录 13 份手册电气特性表的文件名、页码和 20%–80% 边沿时间。可用 `PDF_TEXT_DIR=/path/to/text node test-fixes.js` 再核对同名的 `pdftotext -layout` 文本。

## 开源协议与第三方声明

- 本项目源码采用 [MIT License](LICENSE) 开源。
- 差分电路仿真引擎基于 `ngspice`（BSD-3-Clause）与 `eecircuit-engine`（MIT），详见 `vendor/eecircuit-engine.LICENSE`。
- 内置字体 `Archivo` 采用 SIL Open Font License 1.1，详见 `vendor/archivo/OFL.txt`。

## 免责与专利提示

- 本项目为**非官方开源工具**，器件参数与曲线均整理自公开数据手册，部分未公开条件采用工程近似假设；输出结论和文档在正式工程决策或发给客户前须由专业工程师复核。
- 相噪分析模块中的混叠折叠算法涉及 JitterLabs 相关美国专利（US 10,802,074、US 11,231,459、US 11,592,480），对外分发或商业使用前请自行完成法律评估。
