/**
 * 工具方法：解析和规范化项目负责人字段
 *
 * - 支持字符串、JSON 字符串、数组、对象等多种格式
 * - 提取可用于查询 Supabase users 表的标识
 * - 为 UI 组件提供统一的 owner_profile 结构
 */

export const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface OwnerMeta {
  raw: unknown;
  id?: string | null;
  name?: string | null;
  avatar?: string | null;
}

export interface OwnerProfile {
  id?: string | null;
  name: string;
  avatar?: string | null;
}

export interface OwnerLookupResult {
  metaMap: Map<string, OwnerMeta>;
  uuidOwners: string[];
  nameOwners: string[];
}

/**
 * 解析 owner 字段，尽可能提取 id / name / avatar 信息。
 */
export function parseOwnerMeta(owner: unknown): OwnerMeta {
  if (owner === null || owner === undefined) {
    return { raw: owner };
  }

  if (typeof owner === "string") {
    const trimmed = owner.trim();
    if (!trimmed) {
      return { raw: owner };
    }

    const firstChar = trimmed[0];
    const lastChar = trimmed[trimmed.length - 1];
    if (
      (firstChar === "{" && lastChar === "}") ||
      (firstChar === "[" && lastChar === "]")
    ) {
      try {
        const parsed = JSON.parse(trimmed);
        // 避免 JSON 解析结果再次为字符串导致无限递归
        if (parsed === owner) {
          return { raw: owner };
        }
        return parseOwnerMeta(parsed);
      } catch {
        // 解析失败回退为普通字符串
      }
    }

    if (UUID_REGEX.test(trimmed)) {
      return { raw: owner, id: trimmed };
    }

    return { raw: owner, name: trimmed };
  }

  if (Array.isArray(owner)) {
    for (const item of owner) {
      const candidate = parseOwnerMeta(item);
      if (candidate.id || candidate.name) {
        const { raw: _raw, ...rest } = candidate;
        return { raw: owner, ...rest };
      }
    }
    return { raw: owner };
  }

  if (typeof owner === "object") {
    const obj = owner as Record<string, unknown>;
    const idCandidate =
      obj.id ??
      obj.user_id ??
      obj.value ??
      obj.uid ??
      obj.uuid ??
      null;
    const nameCandidate =
      obj.name ??
      obj.label ??
      obj.title ??
      obj.displayName ??
      obj.full_name ??
      obj.fullName ??
      obj.email ??
      obj.username ??
      obj.real_name ??
      obj.realName ??
      null;
    const avatarCandidate =
      obj.avatar ??
      obj.avatar_url ??
      obj.photo ??
      obj.image ??
      null;

    const id = typeof idCandidate === "string" ? idCandidate : null;
    const name = typeof nameCandidate === "string" ? nameCandidate : null;
    const avatar = typeof avatarCandidate === "string" ? avatarCandidate : null;

    return { raw: owner, id, name, avatar };
  }

  return {
    raw: owner,
    name: String(owner),
  };
}

/**
 * 基于项目列表准备用户查询所需的信息。
 */
export function prepareOwnerLookup(
  records: Array<{ id?: string; owner?: unknown }>
): OwnerLookupResult {
  const metaMap = new Map<string, OwnerMeta>();
  const uuidSet = new Set<string>();
  const nameSet = new Set<string>();

  records.forEach((record) => {
    if (!record?.id) return;

    const meta = parseOwnerMeta(record.owner);
    metaMap.set(record.id, meta);

    const candidates = [
      meta.id,
      meta.name,
    ].filter((value): value is string => Boolean(value && value.trim()));

    candidates.forEach((candidate) => {
      if (UUID_REGEX.test(candidate)) {
        uuidSet.add(candidate);
      } else {
        nameSet.add(candidate);
      }
    });
  });

  return {
    metaMap,
    uuidOwners: Array.from(uuidSet),
    nameOwners: Array.from(nameSet),
  };
}

/**
 * 构造统一的 owner_profile，对 UI 组件友好。
 */
export function buildOwnerProfile(
  meta: OwnerMeta | undefined,
  user?: { id: string; name?: string | null; email?: string | null; avatar?: string | null } | null,
  fallbackRaw?: unknown
): OwnerProfile | null {
  if (user) {
    return {
      id: user.id,
      name: user.name || meta?.name || user.email || user.id,
      avatar: user.avatar ?? meta?.avatar ?? null,
    };
  }

  if (meta) {
    const displayName = meta.name || (meta.id && !UUID_REGEX.test(meta.id) ? meta.id : null);
    const id = meta.id ?? null;

    if (displayName || id) {
      return {
        id,
        name: displayName ?? id ?? String(fallbackRaw ?? ""),
        avatar: meta.avatar ?? null,
      };
    }
  }

  if (typeof fallbackRaw === "string" && fallbackRaw.trim()) {
    const trimmed = fallbackRaw.trim();
    return {
      id: UUID_REGEX.test(trimmed) ? trimmed : null,
      name: trimmed,
      avatar: null,
    };
  }

  return null;
}
