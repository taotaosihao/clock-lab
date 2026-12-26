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

## 运行测试

```sh
node test-diag.js
node test-twin.js
node test-power.js
```

## 开源协议与第三方声明

- 本项目源码采用 [MIT License](LICENSE) 开源。
- 差分电路仿真引擎基于 `ngspice`（BSD-3-Clause）与 `eecircuit-engine`（MIT），详见 `vendor/eecircuit-engine.LICENSE`。
- 内置字体 `Archivo` 采用 SIL Open Font License 1.1，详见 `vendor/archivo/OFL.txt`。

## 免责与专利提示

- 本项目为**非官方开源工具**，器件参数与曲线均整理自公开数据手册，部分未公开条件采用工程近似假设；输出结论和文档在正式工程决策或发给客户前须由专业工程师复核。
- 相噪分析模块中的混叠折叠算法涉及 JitterLabs 相关美国专利（US 10,802,074、US 11,231,459、US 11,592,480），对外分发或商业使用前请自行完成法律评估。
