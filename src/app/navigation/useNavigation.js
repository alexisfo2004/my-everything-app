
import { useEffect, useState } from 'react'
import {
  STORAGE_KEYS,
  readLocalStorage,
  writeLocalStorage,
} from '../../data/storage/localStorage'
import { MODULE_LABELS } from '../moduleRegistry/moduleRegistry'

// Keep this export so existing imports remain compatible.
export const sections = MODULE_LABELS

export default function useNavigation() {
  const [section, setSection] = useState('Home')
  const [planningTab, setPlanningTab] = useState('Daily Planner')

  // Sidebar behavior
  const [sidebarExpanded, setSidebarExpanded] = useState(false)
  const [expandedNavSection, setExpandedNavSection] = useState(null)

  const [isMobile, setIsMobile] = useState(() =>
    window.matchMedia('(max-width: 600px)').matches
  )

  // Saved navigation customization
  const [navigationOrder, setNavigationOrder] = useState(() => {
    const saved = readLocalStorage(STORAGE_KEYS.navigation, null)
    const savedOrder = Array.isArray(saved?.order)
      ? saved.order.filter((item) => sections.includes(item))
      : []

    return [
      ...savedOrder,
      ...sections.filter((item) => !savedOrder.includes(item)),
    ]
  })

  const [hiddenNavigationItems, setHiddenNavigationItems] = useState(() => {
    const saved = readLocalStorage(STORAGE_KEYS.navigation, null)

    return Array.isArray(saved?.hidden)
      ? saved.hidden.filter((item) => sections.includes(item))
      : []
  })

  // Save navigation preferences
  useEffect(() => {
    writeLocalStorage(STORAGE_KEYS.navigation, {
      order: navigationOrder,
      hidden: hiddenNavigationItems,
    })
  }, [navigationOrder, hiddenNavigationItems])

  // Monitor screen size
  useEffect(() => {
    const mobileQuery = window.matchMedia('(max-width: 600px)')

    function handleScreenSizeChange(event) {
      setIsMobile(event.matches)

      if (event.matches) {
        setSidebarExpanded(false)
      }
    }

    mobileQuery.addEventListener('change', handleScreenSizeChange)

    return () => {
      mobileQuery.removeEventListener('change', handleScreenSizeChange)
    }
  }, [])

  // Keep sidebar permanently visible on desktop.
  // On phones, it opens and closes as an overlay.
  const sidebarIsOpen = !isMobile || sidebarExpanded

  function moveNavigationItem(draggedItem, targetItem) {
    if (!draggedItem || !targetItem || draggedItem === targetItem) return

    setNavigationOrder((currentOrder) => {
      const updatedOrder = currentOrder.filter(
        (item) => item !== draggedItem
      )

      const targetIndex = updatedOrder.indexOf(targetItem)

      if (targetIndex === -1) return currentOrder

      updatedOrder.splice(targetIndex, 0, draggedItem)

      return updatedOrder
    })
  }

  function toggleNavigationItem(item) {
    setHiddenNavigationItems((currentItems) =>
      currentItems.includes(item)
        ? currentItems.filter((currentItem) => currentItem !== item)
        : [...currentItems, item]
    )
  }

  function resetNavigationSettings() {
    setNavigationOrder([...sections])
    setHiddenNavigationItems([])
    setExpandedNavSection(null)
    setSection('Home')
    setPlanningTab('Daily Planner')
  }

  return {
    sections,

    section,
    setSection,

    planningTab,
    setPlanningTab,

    sidebarExpanded,
    setSidebarExpanded,

    expandedNavSection,
    setExpandedNavSection,

    isMobile,
    sidebarIsOpen,

    navigationOrder,
    setNavigationOrder,

    hiddenNavigationItems,
    setHiddenNavigationItems,

    moveNavigationItem,
    toggleNavigationItem,
    resetNavigationSettings,
  }
}
