import React, { useState } from 'react'
import './Item.css'

const Item = ({ item, toggleChecked, onUpdate, onDelete, onMove, moveTargets = [] }) => {
  const [isEditing, setIsEditing] = useState(false)
  const [editedContent, setEditedContent] = useState(item.content)

  const handleClick = () => setIsEditing(true)

  const handleBlur = () => {
    setIsEditing(false);
    const trimmedContent = editedContent.trim();
    
    if (trimmedContent === '') {
      onDelete(item.id);
    } else if (trimmedContent !== item.content) {
      onUpdate({ ...item, content: trimmedContent })
    }
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') handleBlur()
  }

  return (
    <li className="item-container">
      <input
        type="checkbox"
        className="checkbox"
        checked={item.checked}
        onChange={toggleChecked}
      />
      
      {isEditing ? (
        <div className="edit-wrapper">
          <input
            type="text"
            className="edit-input"
            value={editedContent}
            onChange={(e) => setEditedContent(e.target.value)}
            onBlur={handleBlur}
            onKeyDown={handleKeyDown}
            autoFocus
          />
          {moveTargets.length > 0 && (
            <div className="move-row">
              <span className="move-label">move to</span>
              {moveTargets.map(l => (
                <button
                  key={l.key}
                  type="button"
                  className="move-button"
                  // keep focus on the input so blur doesn't close edit mode first
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    setIsEditing(false)
                    onMove(item, l.key)
                  }}
                >
                  {l.title}
                </button>
              ))}
            </div>
          )}
        </div>
      ) : (
        <span 
          className={`item-text ${item.checked ? 'checked' : ''}`}
          onClick={handleClick}
        >
          {item.content}
        </span>
      )}
    </li>
  );
};

export default Item;