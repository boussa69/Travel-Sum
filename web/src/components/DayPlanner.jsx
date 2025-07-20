import { useEffect, useState } from 'react';
import {
  DndContext,
  closestCenter,
  PointerSensor,
  useSensor,
  useSensors
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  useSortable,
  verticalListSortingStrategy
} from '@dnd-kit/sortable';
import {CSS} from '@dnd-kit/utilities';

function SegmentCard({id, name, type}) {
  const {attributes, listeners, setNodeRef, transform, transition} =
    useSortable({id});
  const style = {
    transform: CSS.Translate.toString(transform),
    transition,
    border:'1px solid #999', padding:6, marginBottom:4,
    background: type==="transport" ? '#e7f3ff' :
               type==="sight"     ? '#eafff3' :
               type==="meal"      ? '#fff7e6' : '#eee'
  };
  return (
    <div ref={setNodeRef} style={style} {...attributes} {...listeners}>
      {name}
    </div>
  );
}

export default function DayPlanner({tourId, token, onChanged}) {
  const [cols,setCols]=useState({});  // {day0:[cards], day1:[cards]}
  const sensors = useSensors(useSensor(PointerSensor));

  const fetchCols=()=>fetch(`/api/v1/tours/${tourId}/planner`,{
    headers:{Authorization:`Bearer ${token}`}
  }).then(r=>r.json()).then(setCols);

  useEffect(()=>{fetchCols()},[]);

  const dayKeys = Object.keys(cols.days||{}).sort((a,b)=>a-b);

  const handleDragEnd = async(e)=>{
    const {active,over} = e;
    if(!over) return;
    if(active.id===over.id) return;

    // find source and destination days
    const srcDay = dayKeys.find(d=>cols.days[d].some(card=>card.id===active.id));
    const dstDay = dayKeys.find(d=>cols.days[d].some(card=>card.id===over.id));
    
    if (srcDay === dstDay) {
      // Moving within the same day - just reorder locally
      setCols(c=>{
        const newCols = {...c.days};
        const srcArr = [...newCols[srcDay]];
        const oldIndex = srcArr.findIndex(c=>c.id===active.id);
        const newIndex = srcArr.findIndex(c=>c.id===over.id);
        newCols[srcDay] = arrayMove(srcArr, oldIndex, newIndex);
        return {...c, days:newCols};
      });
    } else {
      // Moving to a different day
      setCols(c=>{
        const newCols = {...c.days};
        // Remove from source day
        const srcArr = [...newCols[srcDay]];
        const oldIndex = srcArr.findIndex(c=>c.id===active.id);
        const [removedItem] = srcArr.splice(oldIndex, 1);
        
        // Add to destination day
        const dstArr = [...newCols[dstDay]];
        const newIndex = dstArr.findIndex(c=>c.id===over.id);
        dstArr.splice(newIndex, 0, removedItem);
        
        newCols[srcDay] = srcArr;
        newCols[dstDay] = dstArr;
        return {...c, days:newCols};
      });

      // Update the backend with the new day offset
      await fetch(`/api/v1/tours/segment/${active.id}/move`,{
        method:'PATCH',
        headers:{
          'Content-Type':'application/json',
          Authorization:`Bearer ${token}`
        },
        body: JSON.stringify({new_offset:Number(dstDay)})
      });
    }
    
    onChanged();
  };

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
      <div style={{display:'flex',gap:20}}>
        {dayKeys.map(day=>(
          <div key={day} style={{minWidth:200}}>
            <h3>Day {Number(day)+1}</h3>
            <div style={{minHeight: '100px', padding: '8px', border: '1px dashed #ccc', borderRadius: '4px'}}>
              <SortableContext items={cols.days[day]}
                              strategy={verticalListSortingStrategy}>
                {cols.days[day].map(card=>
                  <SegmentCard key={card.id} {...card}/>
                )}
              </SortableContext>
            </div>
          </div>
        ))}
      </div>
    </DndContext>
  );
}