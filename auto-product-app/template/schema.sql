-- 产品集 · 云数据库结构（应用 wbapp_1i01qbhY0681fkr0QdB5Vw）
-- 4 张表 / 5 个索引 / 13 条 RLS 策略，线上已建好并核对。
-- RLS 两道门：先 GRANT 到 authenticated,anon，再 CREATE POLICY，缺一即 42501。
-- owner_id 一律 TEXT（auth.uid() 返回 text），DEFAULT auth.uid() + WITH CHECK 防伪造。

CREATE TABLE profiles (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  owner_id TEXT NOT NULL UNIQUE DEFAULT auth.uid(),
  owner_name TEXT,
  company TEXT,
  contact TEXT,
  avatar TEXT,
  intro TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE products (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  owner_id TEXT NOT NULL DEFAULT auth.uid(),
  owner_name TEXT,
  company TEXT,
  title TEXT NOT NULL,
  title_en TEXT,
  category TEXT NOT NULL DEFAULT '其他',
  trade_type TEXT NOT NULL DEFAULT 'both',      -- export 外贸 / domestic 内贸 / both 都做
  summary TEXT,
  description TEXT,
  specs TEXT,
  price TEXT,
  moq TEXT,
  origin TEXT,
  brand TEXT,
  hs_code TEXT,
  tags TEXT[] NOT NULL DEFAULT '{}',
  images TEXT[] NOT NULL DEFAULT '{}',          -- 压缩后的 data URL，游客可见
  image_paths TEXT[] NOT NULL DEFAULT '{}',     -- 云端原图路径，仅登录用户可签名访问
  has_image BOOLEAN GENERATED ALWAYS AS (coalesce(array_length(images,1),0) > 0) STORED,
                                                -- 生成列：列表排序用「有图优先」，写入无需维护
  status TEXT NOT NULL DEFAULT 'published',     -- published / draft / off
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE inquiries (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  product_id BIGINT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  owner_id TEXT NOT NULL DEFAULT auth.uid(),
  owner_name TEXT,
  contact TEXT NOT NULL,
  message TEXT,
  status TEXT NOT NULL DEFAULT 'new',           -- new / handled
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE favorites (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  owner_id TEXT NOT NULL DEFAULT auth.uid(),
  product_id BIGINT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (owner_id, product_id)
);

CREATE INDEX products_owner_idx ON products(owner_id, created_at DESC);
CREATE INDEX products_list_idx ON products(status, trade_type, category, created_at DESC);
CREATE INDEX products_has_image_idx ON products(has_image DESC, created_at DESC) WHERE status = 'published';
CREATE INDEX inquiries_product_idx ON inquiries(product_id, created_at DESC);
CREATE INDEX inquiries_owner_idx ON inquiries(owner_id, created_at DESC);
CREATE INDEX favorites_owner_idx ON favorites(owner_id);

-- profiles：公开可读，本人可写
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.profiles TO authenticated, anon;
CREATE POLICY profiles_read ON profiles FOR SELECT TO authenticated, anon USING (true);
CREATE POLICY profiles_insert_own ON profiles FOR INSERT TO authenticated, anon WITH CHECK (owner_id = auth.uid());
CREATE POLICY profiles_update_own ON profiles FOR UPDATE TO authenticated, anon USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid());

-- products：已发布的全民可读，草稿/下架仅本人可见；写操作仅本人
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.products TO authenticated, anon;
CREATE POLICY products_read ON products FOR SELECT TO authenticated, anon USING (status = 'published' OR owner_id = auth.uid());
CREATE POLICY products_insert_own ON products FOR INSERT TO authenticated, anon WITH CHECK (owner_id = auth.uid());
CREATE POLICY products_update_own ON products FOR UPDATE TO authenticated, anon USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid());
CREATE POLICY products_delete_own ON products FOR DELETE TO authenticated, anon USING (owner_id = auth.uid());

-- inquiries：买家看自己的，卖家看自己产品下的；卖家可标记处理
ALTER TABLE inquiries ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.inquiries TO authenticated, anon;
CREATE POLICY inquiries_read ON inquiries FOR SELECT TO authenticated, anon
  USING (owner_id = auth.uid() OR EXISTS (SELECT 1 FROM public.products p WHERE p.id = product_id AND p.owner_id = auth.uid()));
CREATE POLICY inquiries_insert_own ON inquiries FOR INSERT TO authenticated, anon WITH CHECK (owner_id = auth.uid());
CREATE POLICY inquiries_update_seller ON inquiries FOR UPDATE TO authenticated, anon
  USING (EXISTS (SELECT 1 FROM public.products p WHERE p.id = product_id AND p.owner_id = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.products p WHERE p.id = product_id AND p.owner_id = auth.uid()));

-- favorites：私有
ALTER TABLE favorites ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.favorites TO authenticated, anon;
CREATE POLICY favorites_read ON favorites FOR SELECT TO authenticated, anon USING (owner_id = auth.uid());
CREATE POLICY favorites_insert ON favorites FOR INSERT TO authenticated, anon WITH CHECK (owner_id = auth.uid());
CREATE POLICY favorites_delete ON favorites FOR DELETE TO authenticated, anon USING (owner_id = auth.uid());
