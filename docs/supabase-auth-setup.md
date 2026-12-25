# Banyanbaum 接 Supabase 登录注册

前端已经改成 Supabase Auth：注册、登录、邮箱验证、重发验证、忘记密码、改密码、注销、个人信息、每日资讯收藏云同步都走 Supabase。每日资讯本身仍读原后端/静态文件，不受账号迁移影响。

## 1. 建表

在目标 Supabase 项目打开 **SQL Editor**，整段运行 `supabase/schema.sql`。

它会创建：

- `public.profiles`：昵称、头像表情、头像底色
- `public.favorites`：每日资讯收藏与自定义分类
- 两张表的 RLS：登录用户只能读写自己的行
- 新用户自动建 profile 的触发器
- `delete_current_user()`：只能删除当前登录账号的注销 RPC

## 2. Auth 回跳地址

在 **Authentication → URL Configuration** 设置：

- Site URL：`https://zilo1002.github.io/Banyanbaum/`
- Redirect URLs 至少加入：
  - `https://zilo1002.github.io/Banyanbaum/**`
  - 本地调试需要时再加 `http://localhost:5173/**`

邮箱验证和找回密码邮件都会回到 `#/account`。

## 3. 前端公开配置

在 **Project Settings → API** 复制：

- Project URL
- Publishable Key（旧项目叫 Anon Key）

本地开发复制 `.env.example` 为 `.env.local` 后填入。GitHub Pages 是静态构建，发布时要把这两个值作为构建环境变量注入，或直接写进前端公开配置；它们本来就会出现在浏览器包里，安全性靠 RLS。

**不要**把 Secret Key / service_role Key 放进前端、仓库或 GitHub Pages。

## 4. 旧账号说明

旧 Turso 账号的密码哈希不能迁到 Supabase Auth，旧用户需要用同一邮箱重新注册；本机收藏还在，重新登录后会合并同步到 Supabase。只存在旧云端、换设备后本机没有的收藏不会自动迁过来。
