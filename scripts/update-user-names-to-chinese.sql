-- 更新用户名字为中文
-- 将英文用户名 (wangdong, fuxiaoyi) 更新为中文名字 (王东, 傅肖忆)

-- 更新 wangdong -> 王东
UPDATE users
SET name = '王东'
WHERE email = 'wangdong@51talk.com';

-- 更新 fuxiaoyi -> 傅肖忆
UPDATE users
SET name = '傅肖忆'
WHERE email = 'fuxiaoyi@51talk.com';

-- 验证更新结果
SELECT
  email,
  name,
  id,
  status
FROM users
ORDER BY email;
