import { useQuery } from '@tanstack/react-query'
import { Link, useLocation } from 'react-router'
import { categoriesQuery } from '../api/queries'
import { buildCategoryTree, type CategoryNode } from '../lib/categoryTree'

function CategoryItem({ node, active }: { node: CategoryNode; active: string | null }) {
  return <li><Link to={`/?category=${encodeURIComponent(node.slug)}`} aria-current={node.slug === active ? 'page' : undefined}>{node.name}</Link>{node.children.length > 0 && <ul>{node.children.map(child => <CategoryItem key={child.id} node={child} active={active} />)}</ul>}</li>
}

export function CategoryNav() {
  const categories = useQuery(categoriesQuery())
  const active = new URLSearchParams(useLocation().search).get('category')
  if (categories.isPending) return <p className="muted">Загружаем категории…</p>
  if (categories.isError) return <p className="muted">Не удалось загрузить категории.</p>
  return <nav className="category-tree" aria-label="Категории"><Link to="/">Все товары</Link><ul>{buildCategoryTree(categories.data).map(node => <CategoryItem key={node.id} node={node} active={active} />)}</ul></nav>
}
