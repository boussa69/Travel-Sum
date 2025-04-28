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

  const fetchCols=()=>fetch(`/api/tours/${tourId}/planner`,{
    headers:{Authorization:`Bearer ${token}`}
  }).then(r=>r.json()).then(setCols);

  useEffect(()=>{fetchCols()},[]);

  const dayKeys = Object.keys(cols.days||{}).sort((a,b)=>a-b);

  const handleDragEnd = async(e)=>{
    const {active,over} = e;
    if(!over) return;
    if(active.id===over.id) return;

    // find over day
    const dstDay = dayKeys.find(d=>cols.days[d].some(card=>card.id===over.id));
    const srcDay = dayKeys.find(d=>cols.days[d].some(card=>card.id===active.id));

    // optimistic reorder
    setCols(c=>{
      const newCols = {...c.days};
      const srcArr = [...newCols[srcDay]];
      const oldIndex = srcArr.findIndex(c=>c.id===active.id);
      const newIndex = srcArr.findIndex(c=>c.id===over.id);
      newCols[srcDay] = arrayMove(srcArr, oldIndex, newIndex);
      return {...c, days:newCols};
    });

    // notify backend only if dayoffset changed
    if(srcDay!==dstDay){
      await fetch(`/api/tours/segment/${active.id}/move`,{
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
    <div style={{display:'flex',gap:20}}>
      {dayKeys.map(day=>(
        <div key={day} style={{minWidth:200}}>
          <h3>Day {Number(day)+1}</h3>
          <DndContext sensors={sensors} collisionDetection={closestCenter}
                      onDragEnd={handleDragEnd}>
            <SortableContext items={cols.days[day]}
                             strategy={verticalListSortingStrategy}>
              {cols.days[day].map(card=>
                <SegmentCard key={card.id} {...card}/>
              )}
            </SortableContext>
          </DndContext>
        </div>
      ))}
    </div>
  );
}