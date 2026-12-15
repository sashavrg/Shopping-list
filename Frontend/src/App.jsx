import React, { useState, useEffect, useRef, useCallback } from 'react'
import Item from './components/Item'
import Notification from './components/Notification'
import SearchFilter from './components/SearchFilter'
import itemService from './services/items'
import './App.css'

const LISTS = [
  { key: 'shopping', title: 'Shopping List' },
  { key: 'home-needs', title: 'Home Needs' },
  { key: 'mercato', title: 'Mercato' },
]



const byContent = (a, b) => a.content.localeCompare(b.content)

// insert or replace an item, keeping the list sorted
const upsert = (items, item) =>
  [...items.filter(i => i.id !== item.id), item].sort(byContent)

function App() {
  const [items, setItems] = useState([])
  const [newItem, setNewItem] = useState('')
  const [searchInput, setSearchInput] = useState('')
  const [showAll, setShowAll] = useState(true)
  const [errorMessage, setErrorMessage] = useState(null)
  const [currentList, setCurrentList] = useState('shopping')
  const [isTitleFading, setIsTitleFading] = useState(false)
  const currentListRef = useRef(currentList)

  const showError = (message) => {
    setErrorMessage(message)
    setTimeout(() => setErrorMessage(null), 5000)
  }

  const loadList = useCallback((list) => {
    itemService
      .getAll(list)
      .then(fetched => {
        // ignore a slow response for a list we've already switched away from
        if (currentListRef.current === list) {
          setItems(fetched.sort(byContent))
        }
      })
      .catch(() => {})
  }, [])

  useEffect(() => {
    currentListRef.current = currentList
    loadList(currentList)
  }, [currentList, loadList])

  // live updates from the server; one stream covers every list
  useEffect(() => {
    const source = new EventSource('/api/events')

    // fires on first connect and on every reconnect: resync anything missed
    source.onopen = () => loadList(currentListRef.current)

    source.addEventListener('created', e => {
      const item = JSON.parse(e.data)
      if (item.list === currentListRef.current) {
        setItems(prev => upsert(prev, item))
      }
    })
    source.addEventListener('updated', e => {
      const item = JSON.parse(e.data)
      setItems(prev => item.list === currentListRef.current
        ? upsert(prev, item)
        : prev.filter(i => i.id !== item.id))
    })
    source.addEventListener('deleted', e => {
      const { id } = JSON.parse(e.data)
      setItems(prev => prev.filter(i => i.id !== id))
    })

    // phones suspend background tabs; resync when the app comes back
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        loadList(currentListRef.current)
      }
    }
    document.addEventListener('visibilitychange', onVisible)

    return () => {
      source.close()
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [loadList])

  const toggleChecked = id => {
    const item = items.find(n => n.id === id)
    const changedItem = { ...item, checked: !item.checked }

    itemService
      .update(id, changedItem)
      .then(returnedItem => setItems(prev => upsert(prev, returnedItem)))
      .catch(() => showError(`Item '${item.content}' was already removed from the server`))
  }

  const addItem = (event) => {
    event.preventDefault()
    if (!newItem.trim()) return
    const itemObject = {
      content: newItem,
      checked: false
    }

    itemService
      .create(itemObject, currentList)
      .then(returnedItem => {
        setItems(prev => upsert(prev, returnedItem))
        setNewItem('')
      })
      .catch(() => showError(`Failed to add '${newItem}'`))
  }

  const updateItem = (updatedItem) => {
    itemService
      .update(updatedItem.id, updatedItem)
      .then(returnedItem => setItems(prev => upsert(prev, returnedItem)))
      .catch(() => showError(`Failed to update '${updatedItem.content}'`))
  }

  const moveItem = (item, list) => {
    itemService
      .update(item.id, { ...item, list })
      .then(() => setItems(prev => prev.filter(i => i.id !== item.id)))
      .catch(() => showError(`Failed to move '${item.content}'`))
  }

  const deleteItem = (id) => {
    itemService
      .remove(id)
      .then(() => setItems(prev => prev.filter(item => item.id !== id)))
      .catch(() => showError('Failed to delete item'))
  }

  const handleItemChange = event => {
    setNewItem(event.target.value)
  }

  const handleShowButton = event => {
    setShowAll(!showAll)
  }

  const handleSearchChange = event => {
    setSearchInput(event.target.value)
  }

  const handleTitleClick = () => {
    if (isTitleFading) return
    setIsTitleFading(true)
    const fadeDurationMs = 200
    setTimeout(() => {
      const idx = LISTS.findIndex(l => l.key === currentList)
      setCurrentList(LISTS[(idx + 1) % LISTS.length].key)
      setTimeout(() => {
        setIsTitleFading(false)
      }, 50)
    }, fadeDurationMs)
  }

  const getListTitle = () => {
    return LISTS.find(l => l.key === currentList).title
  }

  const itemsToShow = items
    .filter(item => showAll || !item.checked)
    .filter(item =>
      item.content.toLowerCase().includes(searchInput.toLowerCase())
)


    return (
      <div>
         <h1
           className={`title-toggle${isTitleFading ? ' title-fade' : ''}`}
           onClick={handleTitleClick}
         >
           {getListTitle()}
         </h1>
        <Notification message={errorMessage} />
        <SearchFilter
          searchInput={searchInput}
          handleSearchChange={handleSearchChange}
        />
        <div>
          <button onClick={handleShowButton}>
            show {showAll ? `missing` : ` all`}
          </button>
        </div>
        <ul className='glassy'>
          {itemsToShow.map(item =>
          <Item
          key={item.id}
          item={item}
          toggleChecked={() => toggleChecked(item.id)}
          onUpdate={updateItem}
          onDelete={deleteItem}
          onMove={moveItem}
          moveTargets={LISTS.filter(l => l.key !== currentList)}
        />
          )}
        </ul>
        <form onSubmit={addItem} className='input-form'>
          <input
          value={newItem}
          onChange={handleItemChange}
          />
        </form>
        <div>
          <button onClick={addItem} type="submit">save</button>
        </div>
      </div>
    )
  }
  
  export default App
