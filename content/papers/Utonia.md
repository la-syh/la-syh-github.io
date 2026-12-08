---
title: Utonia
subtitle:
date: 2026-12-07T09:58:16+08:00
slug: 2e6e063
draft: false
description:
keywords:
comment: true
weight: 0
tags:
  - CV
  - 点云
categories:
  - 论文笔记
hiddenFromHomePage: false
hiddenFromSearch: false
hiddenFromRelated: false
hiddenFromFeed: false
summary:
featuredImagePreview:
featuredImage:
password:
message:
repost:
  enable: false
  url:

# See details front matter: https://fixit.lruihao.cn/documentation/content-management/introduction/#front-matter
---

[文章链接](https://arxiv.org/abs/2603.03283v2)

<!--more-->

从稀疏点云中学习通用表征往往比从图像中更加困难. 一方面来看, 图像存在于标准的稠密网格上, 但点云却是稀疏且无序的; 另一方面, 不同领域往往使用不同的传感器与预处理方式, 进一步导致点云的尺度、密度、采样模式与辅助模态差异极大. 

给点云逐点标语义标签成本极高, 大家希望像 2D 视觉中的 DINOv2 一样, 先用海量无标注点云做自监督预训练 (Self-Supervised Learning, SSL) 学出通用的 3D 特征编码器, 再去微调下游任务, 如今已经有了一定进展: 
- PointMAE / PointM2AE: 类似图像 MAE 遮住一部分点让模型重建, 但只做单个物体且不使用颜色和法向量.
- MSC: 面向室内场景的掩码对比学习, 用到了颜色与法向量.
- Sonata: 借鉴类似 DINOv2 的范式, 配合精巧的扰动和掩码消除了几何捷径, 但仍然区分领域, 室内与室外使用不同的模型.
- Concerto: 继承了 Sonata 并更进一步, 引入 2D-3D 跨模态联合预测, 同时引入了从纯 RGB 视频重建出的点云来扩充数据, 但依然区分领域.

我们有理由期待, 能够构建出一个统一的模型, 同时处理来自各个领域的点云, 这就是文章提出的 Utonia. 

<table style="border-collapse:collapse; margin:1.2em auto; text-align:center;">
  <thead>
    <tr style="border-top:2px solid currentColor; border-bottom:1px solid currentColor;">
      <th style="text-align:left; padding:6px 14px;">Models</th>
      <th style="padding:6px 10px;">室内场景</th>
      <th style="padding:6px 10px;">室外场景</th>
      <th style="padding:6px 10px;">物体资产</th>
      <th style="padding:6px 10px;">视频点云</th>
      <th style="padding:6px 14px;">颜色 / 法向量</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td style="text-align:left; padding:5px 14px;">PointMAE</td>
      <td style="color:#d9534f;">✗</td><td style="color:#d9534f;">✗</td><td style="color:#2ea44f;">✓</td><td style="color:#d9534f;">✗</td><td>不使用</td>
    </tr>
    <tr style="border-bottom:1px solid rgba(128,128,128,0.35);">
      <td style="text-align:left; padding:5px 14px;">PointM2AE</td>
      <td style="color:#d9534f;">✗</td><td style="color:#d9534f;">✗</td><td style="color:#2ea44f;">✓</td><td style="color:#d9534f;">✗</td><td>不使用</td>
    </tr>
    <tr>
      <td style="text-align:left; padding:5px 14px;">MSC</td>
      <td style="color:#2ea44f;">✓</td><td style="color:#d9534f;">✗</td><td style="color:#d9534f;">✗</td><td style="color:#d9534f;">✗</td><td>依赖输入</td>
    </tr>
    <tr>
      <td style="text-align:left; padding:5px 14px;">Sonata</td>
      <td><span style="color:#2ea44f;">✓</span><sub>模型 1</sub></td><td><span style="color:#2ea44f;">✓</span><sub>模型 2</sub></td><td style="color:#d9534f;">✗</td><td style="color:#d9534f;">✗</td><td>依赖输入</td>
    </tr>
    <tr style="border-bottom:1px solid rgba(128,128,128,0.35);">
      <td style="text-align:left; padding:5px 14px;">Concerto</td>
      <td><span style="color:#2ea44f;">✓</span><sub>模型 1</sub></td><td><span style="color:#2ea44f;">✓</span><sub>模型 2</sub></td><td style="color:#d9534f;">✗</td><td><span style="color:#2ea44f;">✓</span><sub>模型 1</sub></td><td>依赖输入</td>
    </tr>
    <tr style="border-bottom:2px solid currentColor; font-weight:600;">
      <td style="text-align:left; padding:5px 14px;">Utonia</td>
      <td style="color:#2ea44f;">✓</td><td style="color:#2ea44f;">✓</td><td style="color:#2ea44f;">✓</td><td style="color:#2ea44f;">✓</td><td>自适应</td>
    </tr>
  </tbody>
</table>

## 概述

文章中提出的 Utonia 主要尝试解决跨领域点云自监督预训练的三个核心问题:
- 输入通道的不统一 (可选的颜色、法线、图像线索).
- 点云稀疏程度与密度的不统一.
- 感知尺度 / 空间度量单位的不统一.

我们通过三种简单的、领域无关的方式解决这些问题: 通过随机化模态掩码来增强对缺失通道的鲁棒性; 采用感知粒度重缩放协调感知尺度; 利用 RoPE 增强的位置提示来实现更具可迁移性的几何编码.

实验表明, Utonia 在单个 PTv3 编码器 (且不引入领域专属模块) 上, 在约 250k 跨领域点云 + 1M CAD 物体资产上实现了稳定的联合自监督预训练. 可以发现: 
1. 不同领域的数据不再互相冲突, 而是彼此互利.
2. 同一个编码器能做到场景级保留重力朝向先验, 同时物体级对重力方向不敏感.
3. 学习到的表征不仅提升了 3D 感知, 接入 VLA 和 VLM 也出现了明显增益.

## 联合预训练的障碍

先使用小模型 (38M 参数的 PTv3) 在室内、室外、物体上做一组线性探测实验.

<table style="border-collapse:collapse; margin:1.2em auto; text-align:center; font-variant-numeric:tabular-nums;">
  <thead>
    <tr style="border-top:2px solid currentColor;">
      <th style="text-align:left; padding:6px 14px 2px; white-space:nowrap;"><span style="display:block; border-bottom:1px solid rgba(128,128,128,0.45); padding-bottom:4px;">Scale &amp; Grid Size</span></th>
      <th colspan="3" style="padding:6px 8px 2px;"><span style="display:block; border-bottom:1px solid rgba(128,128,128,0.45); padding-bottom:4px;">ScanNet200 Val</span></th>
      <th colspan="3" style="padding:6px 8px 2px;"><span style="display:block; border-bottom:1px solid rgba(128,128,128,0.45); padding-bottom:4px;">Waymo Val</span></th>
      <th style="padding:6px 8px 2px;"><span style="display:block; border-bottom:1px solid rgba(128,128,128,0.45); padding-bottom:4px;">PartNetE</span></th>
    </tr>
    <tr style="border-bottom:1px solid currentColor;">
      <th style="text-align:left; padding:4px 14px 6px;">Methods</th>
      <th style="padding:4px 8px 6px;">mIoU</th>
      <th style="padding:4px 8px 6px;">mAcc</th>
      <th style="padding:4px 8px 6px;">allAcc</th>
      <th style="padding:4px 8px 6px;">mIoU</th>
      <th style="padding:4px 8px 6px;">mAcc</th>
      <th style="padding:4px 8px 6px;">allAcc</th>
      <th style="padding:4px 8px 6px;">mIoU</th>
    </tr>
  </thead>
  <tbody>
    <tr style="opacity:0.6; border-bottom:1px solid rgba(128,128,128,0.35);">
      <td style="text-align:left; padding:5px 14px; white-space:nowrap;">Separate domain</td>
      <td style="padding:5px 8px;">34.4</td><td style="padding:5px 8px;">45.7</td><td style="padding:5px 8px;">82.9</td>
      <td style="padding:5px 8px;">60.5</td><td style="padding:5px 8px;">71.6</td><td style="padding:5px 8px;">88.9</td>
      <td style="padding:5px 8px;">41.6</td>
    </tr>
    <tr>
      <td style="text-align:left; padding:5px 14px; white-space:nowrap;">Origin grid size</td>
      <td style="padding:5px 8px;">29.1</td><td style="padding:5px 8px;">39.2</td><td style="padding:5px 8px;">80.7</td>
      <td style="padding:5px 8px;">43.9</td><td style="padding:5px 8px;">56.8</td><td style="padding:5px 8px;">83.6</td>
      <td style="padding:5px 8px;">39.5</td>
    </tr>
    <tr>
      <td style="text-align:left; padding:5px 14px; white-space:nowrap;">Jitter grid size</td>
      <td style="padding:5px 8px;">29.6</td><td style="padding:5px 8px;">40.3</td><td style="padding:5px 8px;">80.7</td>
      <td style="padding:5px 8px;">42.6</td><td style="padding:5px 8px;">55.8</td><td style="padding:5px 8px;">82.7</td>
      <td style="padding:5px 8px;">38.7</td>
    </tr>
    <tr style="border-bottom:2px solid currentColor; font-weight:600;">
      <td style="text-align:left; padding:5px 14px; white-space:nowrap; background-color:rgba(59,130,246,0.10);">Fixed grid size</td>
      <td style="padding:5px 8px;">33.5</td><td style="padding:5px 8px;">46.1</td><td style="padding:5px 8px;">82.0</td>
      <td style="padding:5px 8px;">56.6</td><td style="padding:5px 8px;">69.1</td><td style="padding:5px 8px;">87.9</td>
      <td style="padding:5px 8px;">43.5</td>
    </tr>
  </tbody>
</table>

结果表明, 直接把多领域数据混在一起训练不仅不稳定, 还会导致性能的大幅下降, 其中的两大根源在于模态可用性的不一致与空间坐标的差异. 
- 模态可用性的不一致: 不同领域的点云附带的辅助通道不统一. 室内 RGB-D 通常有颜色和法向量; 室外 LiDAR 原生没有这些信息; 很多物体数据集只有裸坐标. 朴素联合训练会让编码器过度依赖这些强辅助通道, 一旦推理时缺失颜色或法向量, 性能就会急剧退化.
- 空间坐标的差异: 主要是 grid_size 的不一致与重力先验的部分不适用.
    1. 在 PTv3 这类稀疏点云网络中 grid_size 决定了局部邻域的物理单位, 由于本身数量级的不同, 对其随机微扰不会解决这一问题, 必须反过来固定一个全局统一的标准网格并将输入点云的坐标重缩放到一致的感知粒度.
    2. 室内与室外场景点云几乎都遵循重力对齐, 通常不敢做大幅度的 x / y 轴旋转, 后果是模型过度依赖绝对高度 z. 然而这一先验无法迁移到任意朝向的细粒度物体点云, 会强烈破坏旋转不变性. 图 \ref{fig:pilot_gravity} 显示出 Sonata 和 Concerto 提取出的特征呈现明显的沿 z 轴从下到上分层的现象, 相比之下, Utonia 显著削弱了这种 z 轴相关性. 

{{< figure src="/images/2e6e063/pilot_gravity.png" label="fig:pilot_gravity" title="Gravity priors influence." width="95%" >}} 

下面我们将逐个解决这些问题.

## Utonia

{{< figure src="/images/2e6e063/method.png" label="fig:method" title="Overview of Utonia." width="95%" >}} 

Utonia 在单个 PTv3 编码器上沿用了 Sonata / Concerto 的师生自蒸馏 (Teacher-Student Self-Distillation) 预训练框架, 下面我们给出三个设计以解决前文提出的问题.

### Causal Modality Blinding

不同领域的点云不共享标准化的输入形式, 我们首先需要定义一个统一的输入接口, 一个简单的方式是将坐标 + 颜色 + 法向量沿通道拼接起来, 缺失的部分填 $0$. 但这样当然会出问题, 此时我们无法阻止模型在得到颜色和法向量时对它们的过度依赖, 甚至有没有颜色、法向量本身都会被作为识别数据来源的线索. 

因此, 我们需要人为切断这种联系, 只把坐标作为唯一的必选模态, 把颜色、法向量各自视为可选模态, 在预训练时加入两个层级的随机丢弃:
- 样本级致盲: 以一定概率将整份点云样本的整个颜色通道或整个法向量通道全部清空. (模拟裸 LiDAR 这类场景)
- 点级致盲: 进一步在样本内部对单个点随机遮挡颜色或法向量. (模拟室外 LiDAR 相机视野盲区内的点无颜色或部分法向量估计出错的这类场景)

将这一改动施加在数据加载阶段之后, 模型就可以很好地处理这一状况.

### Perceptual Granularity Rescale

受人眼近似固定角分辨率的启发, 在体素采样和位置编码之前, 对每个输入点云的坐标乘一个重缩放因子 (rescaling factor), 把空间跨度相差几个数量级的点云统一映射到共享的标准感知粒度.

首先假设我们在全局固定一个统一的标准体素网格边长 $g_{\text{global}}$ (如室内场景常用的 $0.02$ m), 而每个领域本就有一个适合的原始期望粒度 (original desired granularity) $g_d$, 那么对于一个坐标 $\boldsymbol{p}$ 应该有
$$
\left\lfloor \frac{\boldsymbol{p}}{g_d} \right\rfloor = \left\lfloor \frac{s_d\boldsymbol{p}}{g_{\text{global}}} \right\rfloor
$$
其中 $s_d$ 就是我们要的重缩放因子, 它应该等于 $\frac{g_{\text{global}}}{g_d}$. 重缩放后被送入网络的坐标与后续的位置编码等也会被一并对齐到以 $g_{\text{global}}$ 为基准单位的统一尺度.

然而, 如果在训练时将 $s_d$ 设为固定的常数, 模型就会过拟合到某一个死板的分辨率 (原论文 Table 7e, Table 7a), 我们需要给它加一个随机扰动. 对于场景级点云, 扰动控制在 $\pm 10\%$, 而对于归一化的物体级点云, 我们将其放宽至 $\pm 50\%$, 并且给 Teacher 和 Student 喂入施加了**不对称**缩放、旋转、平移的同一份点云, 强迫模型在跨视图几何变换后得出一致的语义特征.

推理时, 我们就可以根据下游任务需要, 手动调整重缩放因子来控制有效感知尺度.

对于重力对齐的问题, 我们不强迫不同领域共享同一套坐标系朝向约定. 对于场景级点云, 保留其竖直朝上的物理结构, 数据增强时绕 z 轴做完整旋转, 但只对 x / y 轴做温和的扰动 ($[-\frac{\pi}{64},+\frac{\pi}{64}]$); 对于物体级点云, 三个轴独立采样 $[-\pi, +\pi]$ 做全 SO(3) 旋转.

### RoPE on Granularity-Aligned Coordinates

现在, 重缩放将各领域的空间基本单位做好了对齐, 但点与点的相对几何关系如何影响注意力权重还没有被很好地处理. 原本 PTv3 靠离散体素上的稀疏卷积做位置编码 (CPE) , 我们再给经过对齐的连续坐标加上 3D RoPE, 给注意力一个连续的相对几何表示, 降低对近密远疏和采样模式波动的敏感度.

细节上, 我们给连续坐标不同轴施加一个不同的乘性抖动, 再给 x, y, z 做相同的随机缩放 (均不改变点云本身, 只是对送入 RoPE 的坐标处理) 得到增强后坐标 $\hat{\boldsymbol{p}}$. 对于对应的 Query 或 Key 特征向量 $\boldsymbol{u}$, 把它均匀拆成三段 $\boldsymbol{u}=[\boldsymbol{u}^x;\boldsymbol{u}^y;\boldsymbol{u}^z]$, 分别用三个增强后的坐标分量套用 1D RoPE 再拼回去:

$$
\operatorname{RoPE}_{\text{3D}}(\boldsymbol{u}, \hat{\boldsymbol{p}})=\begin{pmatrix}
\operatorname{RoPE}(\boldsymbol{u}^x, \hat{x})\\
\operatorname{RoPE}(\boldsymbol{u}^y, \hat{y})\\
\operatorname{RoPE}(\boldsymbol{u}^z, \hat{z})
\end{pmatrix}
$$

又由于每个 1D RoPE 内需要两两配对做二维旋转, 所以 PTv3 各阶段通道数必须能被 $6$ 整除.

## 实验

对于数据, 我们采用 $15$ 个跨领域数据集 (约 250k 场景/点云 + 1M Cap3D 物体; Cap3D 每 epoch 随机子采样 90k 平衡配比); 主模型 137M PTv3 (消融用 38M) 先在 4 个高质量精选集 (ScanNet, Structured3D, Waymo, PartNet) 上 Stage 1 稳定初始化, 再全量混训 Stage 2 100 epochs, 动态序列 (如 Waymo) 用多帧聚合喂 Teacher、单帧喂 Student. 主要结论如下:

- Utonia 在室内、室外和物体基准上整体持平或超越单领域 SOTA Concerto. 即使去掉颜色 / 法向量, Utonia 的表现依旧稳定. 以 ScanNet 去掉颜色为例, Concerto 线性探测从 77.3 跌至 36.8 mIoU 而 Utonia 维持在 77.0 (原论文 Table 6). 
- 38M 小模型存在跨领域容量瓶颈, 扩容至 137M + 全量数据后, 不同领域的数据不再互相冲突, 而是彼此互利 (原论文 Table 7f).
- PartNetE 上经过全量微调升至 SOTA 62.7, 但线性探测掉到 39.8, 说明大规模混训让主干末层更偏实例 / 物体级全局语义, 细粒度部件线索依然存在但不再容易被单层线性头直接读出.
- 3D RoPE 在单领域下仅对近密远疏的 Waymo 有效, 但在多领域联合训练下在室内、室外与物体级点云均有提升 (原论文 Table 7b).
- 对于下游应用,
  - 机器人操作 (VLA, Tab. 9): 杂乱桌面单目抓取, 成功率 $82.1\%$ (超 Concerto $80.0\%$, Sonata $74.7\%$).
  - 开放世界 3D 部件分割 (P³SAM + 类 SAM 解码器, Tab. 8): PartObjaverse-Tiny 平均 mIoU $57.95$, Sonata $55.57$.
  - VLM 空间推理 (Video-3D LLM, Tab. 10): 冻结 Utonia 提取伪点云几何特征相加注入 2D token, 在 ScanRefer / Multi3DRefer / ScanQA 等基准上稳定涨点. 

## 总结

Utonia 没有去堆复杂领域专用模块, 而是选择用三处简单且领域无关的设计统一了各领域点云. 在模型和数据规模提升后, 单编码器涌现出跨领域的互利, 并且证明稀疏 3D 表征不仅服务了传统 3D 感知, 也能直接提升 VLM 空间推理与 VLA 机器人操作.

之后可能的三大方向:
- 基于 Query 的任务接口.
  - 单层线性探测对多样化的下游任务过于苛刻.
  - 可以尝试在编码器侧引入全局 register tokens 给分类任务提供干净的全局接口, 在解码器侧引入任务条件的 Query-based 解码器, 在不大幅改动预训练主干的前提下按需检索细粒度信息.
- 4D 时空空间认知.
  - 真实物理世界本质上是动态连续的 4D 序列, 未来需要超越简单帧聚合的时空自监督预训练目标, 引入运动感知交互与时序线索, 同时刻画持久的静态结构与随时间演变的动态变化.
- 可扩展、容易部署的下一代稀疏骨干.
  - 当前 PTv3 依赖的稀疏卷积显存开销高且算子 / 系统依赖重, 在进一步扩规模和迈向 4D 序列时会成为瓶颈.
  - 未来需要探索新的稀疏 3D 骨干, 在保留几何表达力的同时, 采用更契合现代硬件的计算模式, 更省显存、更易扩展和部署.