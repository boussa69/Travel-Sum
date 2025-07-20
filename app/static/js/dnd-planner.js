/**
 * Enhanced Drag-and-Drop functionality for the Tour Planner
 * Using @dnd-kit library for a more modern and smooth experience
 */

// Initialize the drag-and-drop functionality when the DOM is fully loaded
document.addEventListener('DOMContentLoaded', () => {
    // Check if @dnd-kit is available
    if (typeof DndKit === 'undefined') {
        console.warn('DND Kit not loaded, falling back to native HTML5 drag and drop');
        return;
    }

    // Initialize the @dnd-kit drag-and-drop system
    initDndKit();
});

/**
 * Initialize the @dnd-kit drag-and-drop system
 */
function initDndKit() {
    const { DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors } = DndKit;
    const { arrayMove, SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy } = DndKit.sortable;

    // Create a container to mount our React app for drag-and-drop
    const dndContainer = document.createElement('div');
    dndContainer.id = 'dnd-container';
    
    // Replace the existing day columns with our dnd container
    const dayColumnsContainer = document.querySelector('.d-flex.overflow-auto');
    if (!dayColumnsContainer) {
        console.error('Day columns container not found');
        return;
    }
    
    // Store the original content for fallback
    const originalContent = dayColumnsContainer.innerHTML;
    dayColumnsContainer.innerHTML = '';
    dayColumnsContainer.appendChild(dndContainer);

    // Get tour data from the page
    const tourId = window.tourId || document.querySelector('[data-tour-id]')?.dataset.tourId;
    if (!tourId) {
        console.error('Tour ID not found');
        // Restore original content
        dayColumnsContainer.innerHTML = originalContent;
        return;
    }

    // Load tour data from the API
    fetch(`/api/v1/tours/${tourId}/planner`)
        .then(response => response.json())
        .then(tourData => {
            // Create React component for the drag-and-drop interface
            initDndInterface(dndContainer, tourData);
        })
        .catch(error => {
            console.error('Error loading tour data:', error);
            // Restore original content as fallback
            dayColumnsContainer.innerHTML = originalContent;
        });
}

/**
 * Initialize the React drag-and-drop interface
 * @param {HTMLElement} container - The container to mount the React app
 * @param {Object} tourData - The tour data from the API
 */
function initDndInterface(container, tourData) {
    const { React, ReactDOM } = window;
    const { DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors } = DndKit;
    const { arrayMove, SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy } = DndKit.sortable;

    // Create the TourPlanner component
    const TourPlanner = () => {
        const [days, setDays] = React.useState(prepareDaysData(tourData));
        const [activeId, setActiveId] = React.useState(null);

        // Setup sensors for drag interaction
        const sensors = useSensors(
            useSensor(PointerSensor),
            useSensor(KeyboardSensor, {
                coordinateGetter: sortableKeyboardCoordinates,
            })
        );

        // Handle drag start
        function handleDragStart(event) {
            const { active } = event;
            setActiveId(active.id);
        }

        // Handle drag end
        function handleDragEnd(event) {
            const { active, over } = event;
            
            if (!over) {
                setActiveId(null);
                return;
            }
            
            if (active.id !== over.id) {
                // Parse the IDs to extract day and segment info
                const activeIdParts = active.id.toString().split('-');
                const overIdParts = over.id.toString().split('-');
                
                // Check if we're moving between days or within the same day
                if (activeIdParts[0] === overIdParts[0]) {
                    // CASE 1: Reordering within the same day
                    const dayId = activeIdParts[0];
                    const dayIndex = days.findIndex(day => day.id === dayId);
                    
                    if (dayIndex !== -1) {
                        // Find the indices of the segments we're reordering
                        const segments = [...days[dayIndex].segments];
                        const oldIndex = segments.findIndex(segment => segment.id.toString() === activeIdParts[1]);
                        const newIndex = segments.findIndex(segment => segment.id.toString() === overIdParts[1]);
                        
                        if (oldIndex !== -1 && newIndex !== -1) {
                            // Use arrayMove from DndKit to reorder the array
                            const reorderedSegments = arrayMove(segments, oldIndex, newIndex);
                            
                            // Create updated days array
                            const updatedDays = [...days];
                            updatedDays[dayIndex] = {
                                ...updatedDays[dayIndex],
                                segments: reorderedSegments
                            };
                            
                            // Update state
                            setDays(updatedDays);
                            
                            console.log('Reordering segments within day', days[dayIndex].offset);
                            // Call API to update the segment order
                            // Extract actual segment IDs from combined IDs (dayId-segmentId)
                            const actualSegmentIds = reorderedSegments.map(segment => segment.id);
                            updateSegmentOrder(days[dayIndex].id, actualSegmentIds);
                        }
                    }
                } else {
                    // CASE 2: Moving between days
                    // Find the source and destination day
                    const sourceDay = days.find(day => day.id === activeIdParts[0]);
                    const destDay = days.find(day => day.id === overIdParts[0]);

                    if (sourceDay && destDay) {
                        // Move the segment between days
                        const updatedDays = [...days];
                        const sourceIndex = updatedDays.findIndex(day => day.id === sourceDay.id);
                        const destIndex = updatedDays.findIndex(day => day.id === destDay.id);
                        
                        // Find and remove the segment from source day
                        const segmentIndex = updatedDays[sourceIndex].segments.findIndex(
                            segment => segment.id.toString() === activeIdParts[1]
                        );
                        
                        if (segmentIndex !== -1) {
                            const [movedSegment] = updatedDays[sourceIndex].segments.splice(segmentIndex, 1);
                            
                            // Add the segment to destination day at the correct position
                            // Either at the end or before the targeted segment
                            const destSegmentId = overIdParts[1];
                            const destSegmentIndex = updatedDays[destIndex].segments.findIndex(
                                segment => segment.id.toString() === destSegmentId
                            );
                            
                            if (destSegmentIndex !== -1) {
                                // Insert before the target segment
                                updatedDays[destIndex].segments.splice(destSegmentIndex, 0, movedSegment);
                            } else {
                                // Add to the end of the day
                                updatedDays[destIndex].segments.push(movedSegment);
                            }
                            
                            // Update state
                            setDays(updatedDays);
                            
                            // Call API to update the segment position
                            updateSegmentPosition(movedSegment.id, destDay.offset);
                            
                            // Update the segment order for both days
                            console.log('Updating segment order for source day:', sourceDay.offset);
                            const sourceSegmentIds = updatedDays[sourceIndex].segments.map(segment => segment.id);
                            updateSegmentOrder(sourceDay.id, sourceSegmentIds);
                            
                            console.log('Updating segment order for destination day:', destDay.offset);
                            const destSegmentIds = updatedDays[destIndex].segments.map(segment => segment.id);
                            updateSegmentOrder(destDay.id, destSegmentIds);
                        }
                    }
                }
            }
            
            setActiveId(null);
        }

        // Handle drag over for sorting within a day
        function handleDragOver(event) {
            const { active, over } = event;
            
            if (!over) return;
            
            const activeId = active.id;
            const overId = over.id;
            
            // Check if the drag is within the same day
            const [activeDayId, activeSegmentIndex] = activeId.toString().split('-');
            const [overDayId, overSegmentIndex] = overId.toString().split('-');
            
            if (activeDayId === overDayId && activeSegmentIndex !== overSegmentIndex) {
                // Reorder segments within the same day
                const dayIndex = days.findIndex(day => day.id === activeDayId);
                if (dayIndex !== -1) {
                    const updatedDays = [...days];
                    const segments = [...updatedDays[dayIndex].segments];
                    
                    const oldIndex = segments.findIndex(segment => 
                        `${activeDayId}-${segment.id}` === activeId);
                    const newIndex = segments.findIndex(segment => 
                        `${overDayId}-${segment.id}` === overId);
                    
                    if (oldIndex !== -1 && newIndex !== -1) {
                        updatedDays[dayIndex].segments = arrayMove(segments, oldIndex, newIndex);
                        setDays(updatedDays);
                        
                        // You might want to call an API here to persist the order
                    }
                }
            }
        }

        return (
            <DndContext
                sensors={sensors}
                collisionDetection={closestCenter}
                onDragStart={handleDragStart}
                onDragEnd={handleDragEnd}
                onDragOver={handleDragOver}
            >
                <div className="d-flex overflow-auto">
                    {days.map(day => (
                        <DayColumn 
                            key={day.id} 
                            day={day} 
                            activeId={activeId} 
                        />
                    ))}
                </div>
            </DndContext>
        );
    };

    // DayColumn component
    const DayColumn = ({ day, activeId }) => {
        const handleDeleteDay = () => {
            if (confirm(`Are you sure you want to delete Day ${day.number}?`)) {
                // Call the API to delete the day
                fetch(`/api/v1/tours/${tourId}/day/${day.offset}`, {
                    method: 'DELETE',
                    headers: {
                        'Content-Type': 'application/json'
                    }
                })
                .then(response => {
                    if (!response.ok) {
                        throw new Error('Failed to delete day');
                    }
                    return response.json();
                })
                .then(data => {
                    // Refresh the page to show updated days
                    window.location.reload();
                })
                .catch(error => {
                    console.error('Error deleting day:', error);
                    alert('Error deleting day. Please try again.');
                });
            }
        };

        return (
            <div className="day-column">
                <div className="d-flex justify-content-between align-items-center">
                    <h3>Day {day.number}</h3>
                    <button 
                        className="btn btn-sm btn-outline-danger delete-day-btn" 
                        onClick={handleDeleteDay}
                        title="Delete this day"
                        aria-label="Delete Day"
                    >
                        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" className="feather feather-trash-2">
                            <polyline points="3 6 5 6 21 6"></polyline>
                            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                            <line x1="10" y1="11" x2="10" y2="17"></line>
                            <line x1="14" y1="11" x2="14" y2="17"></line>
                        </svg>
                    </button>
                </div>
                <SortableContext
                    items={day.segments.map(segment => `${day.id}-${segment.id}`)}
                    strategy={verticalListSortingStrategy}
                >
                    <div className="day-container" id={`day-${day.offset}`} data-day={day.offset}>
                        {day.segments.map(segment => (
                            <SortableSegment
                                key={`${day.id}-${segment.id}`}
                                id={`${day.id}-${segment.id}`}
                                segment={segment}
                                dayId={day.id}
                                isActive={`${day.id}-${segment.id}` === activeId}
                            />
                        ))}
                    </div>
                </SortableContext>
            </div>
        );
    };

    // SortableSegment component
    const SortableSegment = ({ id, segment, dayId, isActive }) => {
        const { attributes, listeners, setNodeRef, transform, transition } = DndKit.useSortable({
            id,
            data: {
                segment,
                dayId
            }
        });

        const style = {
            transform: transform ? `translate3d(${transform.x}px, ${transform.y}px, 0)` : undefined,
            transition,
            opacity: isActive ? 0.5 : 1,
            zIndex: isActive ? 999 : 1
        };

        return (
            <div 
                ref={setNodeRef}
                style={style}
                {...attributes}
                {...listeners}
                className={`segment-card ${segment.type}-card`}
                id={`segment-${segment.id}`}
                data-segment-id={segment.id}
                data-type={segment.type}
            >
                <div className="d-flex justify-content-between">
                    <strong>{segment.name}</strong>
                    <span className="badge bg-dark">{segment.type}</span>
                </div>
            </div>
        );
    };

    // Helper function to prepare days data from the API response
    function prepareDaysData(tourData) {
        const daysData = [];
        
        // Extract days from the API response
        if (tourData && tourData.days) {
            // Sort days by offset
            const dayOffsets = Object.keys(tourData.days).map(Number).sort((a, b) => a - b);
            
            // Create a day object for each day
            dayOffsets.forEach((offset, index) => {
                daysData.push({
                    id: `day-${offset}`,
                    offset: offset,
                    number: index + 1,
                    segments: tourData.days[offset] || []
                });
            });
        }
        
        return daysData;
    }

    // Function to update segment position via API
    function updateSegmentPosition(segmentId, newDayOffset) {
        // Extract the actual segment ID from the combined ID
        const actualSegmentId = segmentId.toString().split('-')[1];
        
        fetch(`/api/tours/segment/${actualSegmentId}/move`, {
            method: 'PATCH',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                new_offset: parseInt(newDayOffset)
            })
        })
        .then(response => {
            if (!response.ok) {
                throw new Error('Failed to update segment position');
            }
            return response.json();
        })
        .then(data => {
            // Refresh cost data after successful update
            if (typeof refreshCostData === 'function') {
                refreshCostData();
            }
        })
        .catch(error => {
            console.error('Error updating segment position:', error);
        });
    }
    
    // Function to update segment order within a day
    function updateSegmentOrder(dayId, segmentIds) {
        console.log('updateSegmentOrder called with dayId:', dayId, 'segmentIds:', segmentIds);
        
        // Extract the day offset from the dayId (e.g., 'day-0' -> 0)
        const dayOffset = parseInt(dayId.split('-')[1]);
        console.log('Extracted day offset:', dayOffset);
        
        // Filter out any undefined or null segment IDs
        const validSegmentIds = segmentIds.filter(id => id !== undefined && id !== null);
        
        if (validSegmentIds.length === 0) {
            console.warn('No valid segment IDs provided for reordering. Skipping API call.');
            return;
        }
        
        // Call the API to update segment order
        console.log(`Making API call to /api/v1/tours/${tourId}/day/${dayOffset}/order with segment IDs:`, validSegmentIds);
        
        fetch(`/api/v1/tours/${tourId}/day/${dayOffset}/order`, {
            method: 'PATCH',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                segment_ids: validSegmentIds
            })
        })
        .then(response => {
            console.log('API response status:', response.status);
            if (!response.ok) {
                throw new Error(`Failed to update segment order: ${response.status} ${response.statusText}`);
            }
            return response.json();
        })
        .then(data => {
            console.log('Update segment order successful:', data);
            // Refresh cost data after successful update
            if (typeof refreshCostData === 'function') {
                refreshCostData();
            }
        })
        .catch(error => {
            console.error('Error updating segment order:', error);
        });
    }

    // Render the React component to the container
    ReactDOM.render(<TourPlanner />, container);
}
