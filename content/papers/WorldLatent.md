---
title: WorldLatent
subtitle:
date: 2026-12-03T10:29:08+08:00
slug: bd4dfff
draft: false
description:
keywords:
comment: true
weight: 0
tags:
  - World Model
  - CV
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

[文章链接](https://arxiv.org/abs/2611.31209v1)

<!--more-->

{{< figure src="/images/bd4dfff/Teaser.png" label="fig:Teaser" title="Paradigm shift toward unified 4D world modeling" width="75%" >}}

前人在结合 3D/4D 几何与视频生成上做了诸多努力, 大致有以下几种路线:
1. 单向改造
    - 把视频扩散模型的输出直接改成深度或点云, 结果丢掉了生成 RGB 视频的能力 (DepthCrafter, Geo4D, UniGeo).
    - 给视频扩散模型单向注入几何或相机条件, 或将其特征与 3D 几何教师对齐以辅助生成 (CameraCtrl, Gen3C, Geometry Forcing).
2. 局部联合 Tokenizer
    - Orchid (ICCV 2025): 训练了一个融合 RGB + 深度 + 法线的联合 VAE, 但只做静态的 2D 图片, 而且做感知时还需要单独做一轮针对性微调.
    - MotionCrafter (2026): 学了 4D 几何与运动 VAE, 但没有 RGB 外观生成.
3. 联合扩散
    - 几乎都是跳过多模态 Tokenizer, 直接拼接 (Heuristic Stacking): 拿一个冻结的 RGB 视频 VAE, 把深度图、相机射线也硬塞进去各自编成一份 latent, 喂进模型时:
      - 要么按序列拼成多条 Token 流, Token 数量成倍增长;
      - 要么按通道直接堆在一起, 跨模态冗余极大.
    - 并且它们在场景和任务上也有妥协: WVD (CVPR 2025) 只做静态场景且仅支持图生条件; Aether (ICCV 2025) 只在合成数据上训练, 而且丢掉了文本提示控制, 没法做开放世界文生 4D 或文本编辑.

我们希望在 3 的基础上实现真正跨模态融合的 4D Tokenizer.

## 概述

受 NLP 靠共享 token 统一理解与生成的启发, 我们提出 WorldLatent, 期待通过建立一套共享的 4D 表征协议打破上述割裂与硬拼接的局限.

首先, 我们通过多模态 WorldVAE 将 RGB、深度与相机射线真正**融合**进紧凑的统一 4D latent space, 再在此空间内训练单个扩散模型, 通过对缺失模态进行掩码, 把 4D 感知、文生 4D 与深度可控编辑统一为同一套去噪流程.

在 14B 规模下的验证表明, 该统一模型既能在感知上逼近专精模型, 又能显著提升生成视频的 3D 镜头动态与一致性.

## 时空 4D 模态表示

我们的首要任务是对齐各个模态, 对于持续 $T$ 帧、分辨率为 $H \times W$ 的动态场景而言, RGB 和深度都是 $T \times H \times W$ 的像素网格, 而传统的相机轨迹却是每帧一个内参矩阵 $\boldsymbol{K}_t$ 和 camera-to-world (c2w) 矩阵 $[\boldsymbol{R}_t|\boldsymbol{o}_t]$. 为了将它们对齐, 我们采用 Plücker 射线坐标参数化相机轨迹, 具体而言, 我们用两个 $3$ 维向量唯一表示第 $t$ 帧像素 $(u,v)$ 的射线:
- 单位射线方向 (unit ray direction): $\boldsymbol{d}_{t,u,v} \in \mathbb R^3$, 要求 $\|\boldsymbol{d}_{t,u,v}\|=1$. 它用来表示视线在世界坐标系下的指向, 把相机旋转 $\boldsymbol{R}_t$ 和内参都编码了进去.
- 射线矩 (ray moment): $\boldsymbol{m}_{t,u,v}=\boldsymbol{o}_t \times \boldsymbol{d}_{t,u,v} \in \mathbb R^3$, 其中 $\boldsymbol{o}_t$ 是世界坐标下的相机光心位置. 它用光心位置和方向向量的叉积把相机平移位置 $\boldsymbol{o}_t$ 编码进去.

这里我们引入射线矩而不是直接用光心位置的原因在于:
1. $\boldsymbol{o}_t$ 在每一帧的各像素处都相同, 但 $\boldsymbol{m}_{t,u,v}$ 把位置和方向融进了每个像素, 时间和空间上都平滑连续, 更利于训练.
2. $(\boldsymbol{o}_t, \boldsymbol{d}_{t,u,v})$ 的表达存在冗余, 它与 $(\boldsymbol{o}_t+\lambda \boldsymbol{d}_{t,u,v},\boldsymbol{d}_{t,u,v})$ 其实表达了同一条直线, 引入射线矩消除了这一冗余. 虽然此时单条射线无法再解出 $\boldsymbol{o}_t$, 但只需联立同一帧的各射线得到交点即可.

总之, 经过上述参数化, 任意 4D 场景被我们表示成了 $4$ 个对齐的张量:
- RGB 视频: $\boldsymbol{X}_1=\boldsymbol{I}\in\mathbb R^{T\times H\times W\times 3}$.
- 4D 深度图: $\boldsymbol{X}_2=\boldsymbol{D}\in\mathbb R^{T\times H\times W\times 1}$.
- 相机射线方向: $\boldsymbol{X}_3=\boldsymbol{d}\in\mathbb R^{T\times H\times W\times 3}$.
- 相机射线矩: $\boldsymbol{X}_4=\boldsymbol{m}\in\mathbb R^{T\times H\times W\times 3}$.

这样一来, 我们就可以直接复用预训练视频 VAE 进行编码.

## WorldVAE

{{< figure src="/images/bd4dfff/Pipeline.png" label="fig:Pipeline" title="WorldLatent training pipeline" width="95%" >}} 

### 编码与融合

如图 \ref{fig:Pipeline} (a) 所示, 首先用 $4$ 个由预训练的 Wan2.1 视频 VAE 初始化的 Encoder $E_{1..4}$ 把每个模态 $\boldsymbol{X}_{1..4}$ 按照 $(f_t,f_s)$ 时空降采样成 $\boldsymbol{f}_i=E_i(\boldsymbol{X}_i) \in \mathbb R^{T' \times H' \times W' \times C}$, 再引入一个 DPT 来实现跨模态融合 $\mathcal{F}_{DPT}$. 具体而言, 我们在 $4$ 个 ViT 中间层将各个模态沿通道拼接, 经过 LayerNorm + 两层 GELU MLP 压缩为单一的融合 token 网格, 再经过时序混合模块做帧之间的自注意力. 最后自顶向下聚合中间状态, 参数化高斯后验分布并采样得到
$$
\boldsymbol{z}_{4d}=\mathcal{F}_{DPT}\big( E_1(\boldsymbol{I}),E_2(\boldsymbol{D}),E_3(\boldsymbol{d}),E_4(\boldsymbol{m}) \big) \in \mathbb R^{T' \times H' \times W' \times C_{fused}}
$$
输出尺寸与纯 RGB VAE 的 Token 数量保持一致, 只把通道数翻倍, 对 14B DiT 而言只影响首尾的 patch embedding 与输出投影层, 开销只增加 $0.02\%$.

### 解码与训练

得到 $\boldsymbol{z}_{4d}$ 后, 将其送入 $4$ 个模态特定的解码器 $D_{1..4}$ 各自独立做时空上采样, 还原出四个模态 $\hat{\boldsymbol{X}}_i=D_i(\boldsymbol{z}_{4d})$, 其中 $D_{1..4}$ 同样由预训练 Wan2.1 视频 VAE 解码器初始化. 训练时, 我们冻结 $4$ 个 Encoder, 只训练 $\mathcal{F}_{DPT}$ 并微调 $4$ 个 Decoder.

我们采用端到端的方式优化 WorldVAE, 损失设计为
$$
\mathcal{L}_{VAE}=\sum_{i=1}^{4} \lambda_i \|\boldsymbol{X}_i-\hat{\boldsymbol{X}}_i\|_1 + \lambda_p \mathcal{L}_{LPIPS}(\boldsymbol{I},\hat{\boldsymbol{I}}) + \lambda_g \mathcal{L}_{grad}(\boldsymbol{D},\hat{\boldsymbol{D}}) + \lambda_{pts}\mathcal{L}_{pts}(\boldsymbol{P},\hat{\boldsymbol{P}}) + \lambda_{KL} D_{KL}
$$

其中 $\mathcal{L}_{LPIPS}$ 用于抑制 RGB 画面发糊; $\mathcal{L}_{grad}$ 保持物体边缘锐利; $\mathcal{L}_{pts}$ 监督由解码深度 $\hat{\boldsymbol{D}}$ 和 Plücker 射线图 $(\hat{\boldsymbol{d}},\hat{\boldsymbol{m}})$ 共同反投影得到的三维点图 $\hat{\boldsymbol{P}}$, 用于保证跨模态几何一致性; $D_{KL}$ 项对 $\boldsymbol{z}_{4d}$ 进行正则化, 使其贴近标准正态分布.

### 部分模态掩码

如果训练 WorldVAE 时只提供全套 $4$ 个模态, 那么遇到往往只给出一部分模态的实际任务时模型就会出现问题. 解决方案是在训练时就只随机抽选一部分输入模态, 并把缺失的模态流在进入 $\mathcal{F}_{DPT}$ 融合前替换为可学习的掩码 token, 这样一来, WorldVAE 便能够将任意模态子集编码到同一潜空间中, 为下一阶段的统一扩散建模提供条件输入.[^1]

[^1]: 这几乎必然带来的要求是, 缺失模态的 Loss 置为 $0$.

## Unified Any-to-4D 扩散建模

现在, WorldVAE 允许我们将一部分模态几乎无损地压缩到 latent space 中再通过 Decoder 还原, 接下来我们的期待是能通过另一个模型, 在同一个 latent space 中补齐缺失的模态.

首先把已经训练好的 WorldVAE 冻结, 我们将在统一的 $\boldsymbol{z}_{4d}$ 潜空间中用预训练的 Wan2.1-T2V-14B (DiT) 全参数微调单个扩散主干网络 $v_\theta$.

### 统一接口

将已观测到的模态子集 $\mathcal{S} \subseteq \{1,2,3,4\}$ 编码成同尺寸的部分条件潜变量
$$
\boldsymbol{c}_{4d}(\mathcal S) = \mathcal{F}_{DPT}\Big( \big\{ \mathbb I[i \in \mathcal S] \cdot E_i(\boldsymbol{X}_i) + \mathbb I[i \notin \mathcal S]\cdot \boldsymbol{0}_i \big\}_{i=1}^{4} \Big)
$$
式子中的 $\boldsymbol{0}_i$ 指的是缺失模态对应的占位掩码 token. 于是不改模型结构, 只切换 $(\mathcal S,\boldsymbol{c}_{text})$ 就能直接统一三大任务:
- **4D 感知**: $\mathcal S = \{1\}$ (仅 RGB), $\boldsymbol{c}_{text} = \varnothing$ 去噪出 $\boldsymbol{z}_{4d}$ 后由 $D_{2..4}$ 解码深度与相机轨迹.
- **文生 4D**: $\mathcal S = \varnothing$ + 文本 $\boldsymbol{c}_{text}$ 去噪出 $\boldsymbol{z}_{4d}$ 后由 $D_{1..4}$ 解码 RGB、深度与相机.
- **可控 4D 编辑**: $\mathcal S=\{2\}$ (仅深度) + 新文本 $\boldsymbol{c}_{text}$ 锁死 3D 几何去噪出 $\boldsymbol{z}_{4d}$ 后由 $D_1$ 解码 RGB.

### 单循环多任务扩散训练

给定一个模态完整的 $\boldsymbol{z}_{4d}$ 以及随机采样扩散时间步 $\tau \in [0,1]$, 我们通过 $\boldsymbol{\epsilon} \sim \mathcal N(\boldsymbol{0},\boldsymbol{I})$ 构造出带噪潜变量 $\boldsymbol{z}_\tau=\alpha_{\tau}\boldsymbol{z}_{4d}+\sigma_\tau \boldsymbol{\epsilon}$, 把 $\boldsymbol{c}_{4d}$ 和 $\boldsymbol{z}_\tau$ 沿通道维度拼接输入 DiT, 沿用原版 Wan2.1 通过 Cross-Attention 注入 $\boldsymbol{c}_{text}$, 去噪损失统一使用
$$
\mathcal{L}_{diff}(\theta)=\mathbb E\Big[ \|v_\theta (\boldsymbol{z}_\tau , \boldsymbol{c}_{4d}(\mathcal S),\tau , \boldsymbol{c}_{text}) - \boldsymbol{v}_{target}\|_2^2 \Big]
$$
其中每个 batch 按任务分布 $(\mathcal S,\boldsymbol{c}_{text}) \sim p_{task}$ 随机混合采样上述三类任务, $\boldsymbol{v}_{target}$ 为真值速度 (Flow Matching 下如 $\boldsymbol{\epsilon} - \boldsymbol{z}_{4d}$) 或噪声目标, 全任务共享同一套参数与优化目标.

推理时从纯 Gauss 噪声 $\boldsymbol{z}_1 \sim \mathcal N(\boldsymbol{0},\boldsymbol{I})$ 出发, 给定对应任务的 $\boldsymbol{c}_{4d}(\mathcal S)$ 与 $\boldsymbol{c}_{text}$, 用 Euler 采样器迭代去噪得到 $\boldsymbol{z}_{4d}$, 最后送入冻结的 Decoder 即可.

## 实验

> 这里只做简要介绍, 具体可参考原论文.

- 数据采用约 $1.4M$ 条 $17$ 帧 $512 \times 512$ 视频片段, 并使用 DA3-Giant 对缺乏稠密 4D 真实值的视频片段标注深度和相机位姿.
- 主模型全参数微调 Wan2.1-T2V-14B, 消融实验用 1.3B.

相比分开编码拼序列 (Token 变为原先的 $3$ 倍), WorldVAE 保持 $5,120$ 个 DiT token 不变, 1.3B 同预算消融中它在深度内点率 $\delta_1$、射线方向误差、时序漂移和相机位姿 AUC@30 上均显著优于通道硬拼接 64ch. 对于 4D 感知、4D 生成与编辑, WorldLatent-14B 表现同样出色.

### 对潜空间的探索

文章里还有一段非常有意思的内容, 前面我们将 RGB、深度和相机射线全部揉进了同一个 $32$ 维向量 $\boldsymbol{z}_{4d} \in \mathbb R^{32}$ 里, 那在这其中外观和几何到底是纠缠在一起的还是有一定的正交关系?

对同一段视频的每个时空网格点, 我们现在同时有 WorldVAE 产生的 $\boldsymbol{z}_{4d}\in \mathbb R^{32}$ 和原版 Wan2.1 纯 RGB VAE 产生的纯外观向量 $\boldsymbol{z}_v \in \mathbb R^{16}$. 作者直接做了一个岭回归试图拟合一个矩阵 $\boldsymbol{W} \in \mathbb R^{32 \times 16}$ 使得 $\boldsymbol{W}^\top \boldsymbol{z}_{4d} \approx \boldsymbol{z}_v$. 结果是决定系数达到了惊人的 $R^2=0.96$.

{{< figure src="/images/bd4dfff/Abla_Decomp.png" label="fig:Abla_Decomp" title="Linear subspace decomposition of WorldLatent" width="40%" >}}

进一步地, 我们有理由期待补空间恰好保存了 3D 几何与相机信息. 图 \ref{fig:Abla_Decomp} 从上到下依次展示了同一深度配不同文本的重渲染视频、外观投影和正交补投影. 第二行随画风剧烈变化而第三行几乎保持不变, 这证明了模型在无显式解耦损失的情况下自发学出了外观与几何的正交分离.

## 总结

WorldLatent 并非首个尝试联合建模外观与几何的文章, 但它真正的突破在于做到了真正跨模态融合的 4D Tokenizer (WorldVAE), 在不增加 DiT token 数量的前提下, 靠部分模态掩码把感知、生成与编辑统一进一个潜空间与单循环扩散框架, 并在 14B 规模下验证了性能逼近专精模型.

目前的验证还只停留在 $17$ 帧、$512 \times 512$ 的短片段, 长时程 4D 场景记忆、大范围相机漫游和长程一致性仍是挑战.