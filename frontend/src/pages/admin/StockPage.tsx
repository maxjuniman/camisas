import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import styled from 'styled-components';
import { useDialog } from '../../components/dialog';
import { Button, Field, Input, Notice } from '../../components/ui';
import { api } from '../../services/api';
import { Product, RefItem, coverOf } from '../../types';

type Row = Product & { quantities: Record<string, number> };
type Draft = Record<string, Record<string, string>>;

export function StockPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [sizes, setSizes] = useState<RefItem[]>([]);
  const [draft, setDraft] = useState<Draft>({});
  const [filter, setFilter] = useState('');
  const [onlyEmpty, setOnlyEmpty] = useState(false);
  const [search, setSearch] = useState('');
  const [found, setFound] = useState<Product[] | null>(null);
  const [saving, setSaving] = useState('');
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const dialog = useDialog();

  const fail = (reason: unknown) => setError(reason instanceof Error ? reason.message : 'Falha na operação.');

  useEffect(() => {
    Promise.all([api.get<Row[]>('/admin/stock'), api.get<RefItem[]>('/admin/taxonomies/sizes')])
      .then(([stock, sizeList]) => {
        setRows(stock.data);
        setSizes(sizeList.data);
      })
      .catch(fail)
      .finally(() => setLoading(false));
  }, []);

  // Tamanhos ativos, mais os inativos que ainda têm peça guardada.
  const columns = sizes.filter((size) => size.isActive !== false || rows.some((row) => (row.quantities[size.id] ?? 0) > 0));
  const totalOf = (row: Row) => Object.values(row.quantities).reduce((sum, value) => sum + value, 0);
  const valueOf = (row: Row, sizeId: string) => draft[row.id]?.[sizeId] ?? String(row.quantities[sizeId] ?? 0);

  function change(rowId: string, sizeId: string, value: string) {
    if (!/^\d{0,4}$/.test(value)) return;
    setMessage('');
    setDraft((current) => ({ ...current, [rowId]: { ...current[rowId], [sizeId]: value } }));
  }

  function discard(rowId: string) {
    setDraft(({ [rowId]: _, ...rest }) => rest);
  }

  async function save(row: Row) {
    const items = columns
      .map((size) => ({ sizeId: size.id, quantity: Number(valueOf(row, size.id) || 0) }))
      .filter((item) => item.quantity > 0 || item.sizeId in row.quantities);
    setSaving(row.id);
    setError('');
    try {
      await api.put(`/admin/stock/${row.id}`, { items });
      const quantities = Object.fromEntries(items.map((item) => [item.sizeId, item.quantity]));
      setRows((current) => current.map((item) => (item.id === row.id ? { ...item, quantities } : item)));
      discard(row.id);
      setMessage(`Estoque de ${row.name} salvo.`);
    } catch (reason) {
      fail(reason);
    } finally {
      setSaving('');
    }
  }

  async function remove(row: Row) {
    if (!(await dialog.confirm(`Tirar ${row.name} da pronta entrega? As quantidades serão apagadas.`))) return;
    try {
      await api.delete(`/admin/stock/${row.id}`);
      setRows((current) => current.filter((item) => item.id !== row.id));
      discard(row.id);
    } catch (reason) {
      fail(reason);
    }
  }

  async function find() {
    if (!search.trim()) return;
    setError('');
    try {
      const { data } = await api.get<{ items: Product[] }>('/admin/products', { params: { q: search.trim(), pageSize: 20 } });
      setFound(data.items);
    } catch (reason) {
      fail(reason);
    }
  }

  function add(product: Product) {
    setRows((current) => [{ ...product, quantities: {} }, ...current]);
    setFound(null);
    setSearch('');
    setFilter('');
    setOnlyEmpty(false);
    setMessage('Informe as quantidades e clique em Salvar.');
  }

  const text = filter.trim().toLowerCase();
  const visible = rows.filter((row) =>
    (!text || `${row.name} ${row.team?.name ?? ''}`.toLowerCase().includes(text))
    && (!onlyEmpty || columns.some((size) => size.id in row.quantities && row.quantities[size.id] === 0) || totalOf(row) === 0));

  return (
    <section>
      <h1>Estoque</h1>
      <p>Camisas a pronta entrega. No site aparecem só os tamanhos com quantidade maior que zero.</p>
      <p>
        <strong>{rows.reduce((sum, row) => sum + totalOf(row), 0)}</strong> peças · <strong>{rows.filter((row) => totalOf(row) > 0).length}</strong> modelos com estoque · <strong>{rows.filter((row) => totalOf(row) === 0).length}</strong> zerados
      </p>
      <Bar onSubmit={(event) => { event.preventDefault(); void find(); }}>
        <Field>Adicionar camisa<Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Nome ou time" /></Field>
        <Button type="submit" $tone="ink">Buscar</Button>
      </Bar>
      {found ? (
        <Results>
          {found.length === 0 ? <li>Nenhum produto encontrado.</li> : null}
          {found.map((product) => (
            <li key={product.id}>
              {product.name}
              {rows.some((row) => row.id === product.id)
                ? <small>já está no estoque</small>
                : <button type="button" onClick={() => add(product)}>Adicionar</button>}
            </li>
          ))}
        </Results>
      ) : null}
      <Bar as="div">
        <Field>Filtrar lista<Input value={filter} onChange={(event) => setFilter(event.target.value)} /></Field>
        <label><input type="checkbox" checked={onlyEmpty} onChange={(event) => setOnlyEmpty(event.target.checked)} /> Só com tamanho zerado</label>
      </Bar>
      {message ? <Notice $kind="ok">{message}</Notice> : null}
      {error ? <Notice $kind="error">{error}</Notice> : null}
      {loading ? <p>Carregando...</p> : null}
      {!loading && visible.length === 0 ? <p>Nenhuma camisa para mostrar.</p> : null}
      {visible.length ? (
        <Scroll>
          <table>
            <thead>
              <tr><th>Camisa</th>{columns.map((size) => <th key={size.id}>{size.name}</th>)}<th>Total</th><th></th></tr>
            </thead>
            <tbody>
              {visible.map((row) => {
                const cover = coverOf(row);
                const dirty = Boolean(draft[row.id]);
                return (
                  <tr key={row.id}>
                    <td>
                      <Name>
                        {cover ? <img src={cover.thumbUrl || cover.url} alt="" /> : null}
                        <Link to={`/admin/produtos/${row.id}`}>{row.name}</Link>
                      </Name>
                    </td>
                    {columns.map((size) => (
                      <td key={size.id}>
                        <Quantity
                          inputMode="numeric"
                          aria-label={`${row.name}, tamanho ${size.name}`}
                          value={valueOf(row, size.id)}
                          disabled={saving === row.id}
                          onFocus={(event) => event.target.select()}
                          onChange={(event) => change(row.id, size.id, event.target.value)}
                        />
                      </td>
                    ))}
                    <td><strong>{columns.reduce((sum, size) => sum + Number(valueOf(row, size.id) || 0), 0)}</strong></td>
                    <td>
                      <Actions>
                        <Button type="button" disabled={!dirty || saving === row.id} onClick={() => void save(row)}>Salvar</Button>
                        <button type="button" onClick={() => void remove(row)}>Remover</button>
                      </Actions>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Scroll>
      ) : null}
    </section>
  );
}

const Bar = styled.form`
  && { display: flex; flex-wrap: wrap; align-items: end; gap: 12px; max-width: none; margin: 12px 0; }
`;
const Results = styled.ul`
  list-style: none;
  margin: 0;
  padding: 0;
  li { display: flex; justify-content: space-between; gap: 12px; padding: 8px 0; border-bottom: 1px solid ${({ theme }) => theme.line}; }
  button { background: none; border: 0; text-decoration: underline; cursor: pointer; }
`;
const Scroll = styled.div`overflow-x: auto;`;
const Name = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 200px;
  img { width: 48px; height: 48px; object-fit: cover; }
`;
const Quantity = styled(Input)`width: 60px; padding: 8px; text-align: center;`;
const Actions = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
  > button:last-child { background: none; border: 0; padding: 0; text-decoration: underline; cursor: pointer; }
`;
