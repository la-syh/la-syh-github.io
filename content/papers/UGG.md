---
title: UGG
subtitle:
date: 2026-12-09T11:55:31+08:00
slug: d684980
draft: false
description:
keywords:
comment: true
weight: 0
tags:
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

[文章链接](https://arxiv.org/abs/2611.14440)

<!--more-->

传统的视觉模型通常分为两类:

|    | 几何感知模型 | 视觉生成模型 |
|:--:|:----------:|:----------:|
| **典型任务** | 深度估计、相机位姿估计 | 视频生成、新视角合成 |
| **输入** | RGB 图像或视频 | 文本、单帧 / 多帧参考图像、相机轨迹等 |
| **输出** | 场景几何 | RGB 图像或视频 |
| **建模方向** | 从观测到几何 | 从条件到观测 |

但这两类任务实际上描述的是同一个世界, 只是已知信息和未知信息不同. 以往的工作常常用不同的模型分别实现这两种任务, 这样做的问题在于
1. 判别式 / 前馈几何模型只给出单一确定性估计，在稀疏视角、遮挡或歧义场景下容易崩溃.
2. 视觉生成模型补全能力强，但缺乏显式 3D 几何约束，容易多视角 / 时序不一致.

## 概览

