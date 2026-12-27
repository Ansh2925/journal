import { requireSupabase } from '@/lib/supabase';
import { JournalPage, PageObject } from '@/document/types';
import { ElementDbRow, Json } from '@/types/database';
import {
  dbRowToPage,
  pageObjectToDbRow,
  pageToDbInsert,
} from './mappers';
import { isUuid, withRetry } from './retry';

export async function fetchPagesByJournalRemote(
  journalId: string,
  options: { limit?: number; offset?: number } = {}
): Promise<JournalPage[]> {
  if (!isUuid(journalId)) return [];
  const client = requireSupabase();
  const limit = options.limit ?? 100;
  const offset = options.offset ?? 0;

  return withRetry(async () => {
    const { data: pageRows, error } = await client
      .from('pages')
      .select('*')
      .eq('journal_id', journalId)
      .order('page_order', { ascending: true })
      .order('created_at', { ascending: true })
      .range(offset, offset + limit - 1);

    if (error) throw new Error(error.message);
    if (!pageRows || pageRows.length === 0) return [];

    const pageIds = pageRows.map((p) => p.id);
    const { data: elementRows, error: elError } = await client
      .from('elements')
      .select('*')
      .in('page_id', pageIds)
      .order('z_index', { ascending: true });

    if (elError) throw new Error(elError.message);

    const byPage: Record<string, ElementDbRow[]> = {};
    for (const el of elementRows ?? []) {
      if (!byPage[el.page_id]) byPage[el.page_id] = [];
      byPage[el.page_id].push(el);
    }

    return pageRows.map((row) => dbRowToPage(row, byPage[row.id] ?? []));
  });
}

export async function fetchPageByIdRemote(
  pageId: string
): Promise<JournalPage | null> {
  if (!isUuid(pageId)) return null;
  const client = requireSupabase();
  return withRetry(async () => {
    const { data: pageRow, error } = await client
      .from('pages')
      .select('*')
      .eq('id', pageId)
      .maybeSingle();

    if (error) throw new Error(error.message);
    if (!pageRow) return null;

    const { data: elementRows, error: elError } = await client
      .from('elements')
      .select('*')
      .eq('page_id', pageId)
      .order('z_index', { ascending: true });

    if (elError) throw new Error(elError.message);
    return dbRowToPage(pageRow, elementRows ?? []);
  });
}

export async function createPageRemote(
  page: JournalPage,
  currentUserId: string | null
): Promise<JournalPage> {
  if (!isUuid(page.journalId)) {
    return page;
  }
  const client = requireSupabase();
  const payload = pageToDbInsert(page);

  const { data: row, error } = await client
    .from('pages')
    .insert(payload)
    .select('*')
    .single();

  if (error || !row) {
    throw new Error(error?.message || 'Failed to create page in Supabase.');
  }

  if (page.objects.length > 0) {
    const elementRows = page.objects.map((obj) =>
      pageObjectToDbRow(obj, row.id, currentUserId)
    );
    const { error: elErr } = await client.from('elements').upsert(elementRows);
    if (elErr) throw new Error(elErr.message);
  }

  return {
    ...page,
    id: row.id,
    createdAt: Date.parse(row.created_at) || page.createdAt,
    updatedAt: Date.parse(row.updated_at) || page.updatedAt,
  };
}

export async function updatePageRemote(page: JournalPage): Promise<void> {
  if (!isUuid(page.id)) return;
  const client = requireSupabase();
  const { error } = await client
    .from('pages')
    .update({
      title: page.title,
      page_order: page.orderIndex,
      background: page.background as unknown as Json,
      page_type: page.pageType,
      entry_date: page.entryDate,
      dimensions: page.dimensions as unknown as Json,
    })
    .eq('id', page.id);

  if (error) throw new Error(error.message);
}

export async function deletePageRemote(pageId: string): Promise<void> {
  if (!isUuid(pageId)) return;
  const client = requireSupabase();
  const { error } = await client.from('pages').delete().eq('id', pageId);
  if (error) throw new Error(error.message);
}

export async function reorderPagesRemote(
  orderedPageIds: string[]
): Promise<void> {
  const uuidIds = orderedPageIds.filter(isUuid);
  if (uuidIds.length === 0) return;
  const client = requireSupabase();
  await Promise.all(
    uuidIds.map(async (pageId, index) => {
      const { error } = await client
        .from('pages')
        .update({ page_order: index })
        .eq('id', pageId);
      if (error) throw new Error(error.message);
    })
  );
}

export async function syncPageElementsRemote(params: {
  page: JournalPage;
  currentUserId: string | null;
  recordHistorySnapshots?: boolean;
  targetElementIds?: string[];
  deletedElementIds?: string[];
}): Promise<void> {
  const {
    page,
    currentUserId,
    recordHistorySnapshots = true,
    targetElementIds,
    deletedElementIds,
  } = params;
  if (!isUuid(page.id) || !isUuid(page.journalId)) return;
  const client = requireSupabase();

  await withRetry(async () => {
    await updatePageRemote(page);

    const { data: existingRows, error: fetchErr } = await client
      .from('elements')
      .select('*')
      .eq('page_id', page.id);

    if (fetchErr) throw new Error(fetchErr.message);

    const existingMap = new Map<string, ElementDbRow>();
    for (const row of existingRows ?? []) {
      existingMap.set(row.id, row);
    }

    const presentIds = new Set(page.objects.map((o) => o.id));
    const removedIds = Array.from(
      new Set((deletedElementIds ?? []).filter(isUuid))
    ).filter((id) => !presentIds.has(id) && existingMap.has(id));

    const targetIdSet = targetElementIds ? new Set(targetElementIds) : null;
    const objectsToSync = targetIdSet
      ? page.objects.filter((obj) => targetIdSet.has(obj.id))
      : page.objects;

    if (objectsToSync.length > 0) {
      const rowsToUpsert = objectsToSync.map((obj) =>
        pageObjectToDbRow(obj, page.id, currentUserId)
      );

      if (recordHistorySnapshots) {
        const historyRows = rowsToUpsert
          .filter((nextRow) => {
            const prev = existingMap.get(nextRow.id ?? '');
            if (!prev) return false;
            return (
              prev.position_x !== nextRow.position_x ||
              prev.position_y !== nextRow.position_y ||
              prev.width !== nextRow.width ||
              prev.height !== nextRow.height ||
              prev.rotation !== nextRow.rotation ||
              prev.z_index !== nextRow.z_index ||
              JSON.stringify(prev.content) !== JSON.stringify(nextRow.content)
            );
          })
          .map((nextRow) => {
            const prev = existingMap.get(nextRow.id ?? '')!;
            return {
              element_id: prev.id,
              user_id: currentUserId,
              previous_data: {
                position_x: prev.position_x,
                position_y: prev.position_y,
                width: prev.width,
                height: prev.height,
                rotation: prev.rotation,
                z_index: prev.z_index,
                content: prev.content,
              } as Json,
            };
          });

        if (historyRows.length > 0) {
          await client.from('element_history').insert(historyRows);
        }
      }

      const { error: upsertErr } = await client
        .from('elements')
        .upsert(rowsToUpsert);
      if (upsertErr) throw new Error(upsertErr.message);
    }

    if (removedIds.length > 0) {
      const { error: delErr } = await client
        .from('elements')
        .delete()
        .eq('page_id', page.id)
        .in('id', removedIds);
      if (delErr) throw new Error(delErr.message);
    }
  });
}

export async function reorderElementsRemote(
  pageId: string,
  objects: PageObject[],
  currentUserId: string | null
): Promise<void> {
  if (!isUuid(pageId) || objects.length === 0) return;
  const client = requireSupabase();
  const rows = objects.map((obj) =>
    pageObjectToDbRow(obj, pageId, currentUserId)
  );
  const { error } = await client.from('elements').upsert(rows);
  if (error) throw new Error(error.message);
}

export async function deleteElementRemote(
  elementId: string,
  pageId?: string
): Promise<void> {
  if (!isUuid(elementId)) return;
  const client = requireSupabase();
  let query = client.from('elements').delete().eq('id', elementId);
  if (pageId && isUuid(pageId)) {
    query = query.eq('page_id', pageId);
  }
  const { error } = await query;
  if (error) throw new Error(error.message);
}

export async function upsertSingleElementRemote(
  pageId: string,
  object: PageObject,
  currentUserId: string | null
): Promise<void> {
  if (!isUuid(pageId) || !isUuid(object.id)) return;
  const client = requireSupabase();
  const row = pageObjectToDbRow(object, pageId, currentUserId);
  const { error } = await client.from('elements').upsert(row);
  if (error) throw new Error(error.message);
}
