/**
 * Enhanced Drag-and-Drop functionality for the Tour Planner
 * Using @dnd-kit library for a more modern and smooth experience
 */

// Initialize the drag-and-drop functionality when the DOM is fully loaded
document.addEventListener('DOMContentLoaded', () => {
    console.log('DOMContentLoaded event fired');
    // Initialize the drag-and-drop system
    initializeDndSystem();
});

/**
 * Initialize the @dnd-kit drag-and-drop system
 */
function initializeDndSystem() {
    console.log('Initializing DnD System');
    
    // Check if we have the necessary libraries
    if (typeof React === 'undefined') {
        console.error('React is not loaded. Cannot initialize drag and drop.');
        return;
    }
    
    if (typeof ReactDOM === 'undefined') {
        console.error('ReactDOM is not loaded. Cannot initialize drag and drop.');
        return;
    }
    
    // Define DndKit global object with all the components we need
    window.DndKit = {
        DndContext: window.DndKitCore && window.DndKitCore.DndContext,
        closestCenter: window.DndKitCore && window.DndKitCore.closestCenter,
        KeyboardSensor: window.DndKitCore && window.DndKitCore.KeyboardSensor,
        PointerSensor: window.DndKitCore && window.DndKitCore.PointerSensor,
        useSensor: window.DndKitCore && window.DndKitCore.useSensor,
        useSensors: window.DndKitCore && window.DndKitCore.useSensors,
        sortable: {
            arrayMove: window.DndKitSortable && window.DndKitSortable.arrayMove,
            SortableContext: window.DndKitSortable && window.DndKitSortable.SortableContext,
            sortableKeyboardCoordinates: window.DndKitSortable && window.DndKitSortable.sortableKeyboardCoordinates,
            verticalListSortingStrategy: window.DndKitSortable && window.DndKitSortable.verticalListSortingStrategy,
            useSortable: window.DndKitSortable && window.DndKitSortable.useSortable
        }
    };
    
    // Check if DndKit is properly initialized
    if (!window.DndKit.DndContext || !window.DndKit.sortable.SortableContext) {
        console.error('DndKit libraries not properly loaded.');
        console.log('DndKitCore available:', !!window.DndKitCore);
        console.log('DndKitSortable available:', !!window.DndKitSortable);
        return;
    }
    
    console.log('DndKit initialized successfully');
    
    // Create a container to mount our React app for drag-and-drop
    const dndContainer = document.createElement('div');
    dndContainer.id = 'dnd-container';
    
    // Replace the existing day columns with our dnd container
    const dayColumnsContainer = document.querySelector('.days-container');
    if (!dayColumnsContainer) {
        console.error('Day columns container not found (.days-container)');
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

    console.log('Loading tour data for ID:', tourId);
    
    // Load tour data from the API
    fetch(`/tours/${tourId}/days`)
    .then(response => {
        if (!response.ok) {
            throw new Error(`Failed to load tour days: ${response.status} ${response.statusText}`);
        }
        return response.json();
    })
    .then(tourData => {
        console.log('Tour data loaded successfully:', tourData);
        // Initialize the React drag-and-drop interface
        initDndInterface(dndContainer, tourData, tourId);
    })
    .catch(error => {
        console.error('Error loading tour days:', error);
        // Fallback to original content
        dayColumnsContainer.innerHTML = originalContent;
        alert('Error loading tour days. Please refresh the page.');
    });
}

/**
 * Initialize the React drag-and-drop interface
 * @param {HTMLElement} container - The container to mount the React app
 * @param {Object} tourData - The tour data from the API
 * @param {string} tourId - The ID of the current tour
 */
function initDndInterface(container, tourData, tourId) {
    console.log('Initializing DnD Interface');
    
    const { DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors } = window.DndKit;
    const { arrayMove, SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy, useSortable } = window.DndKit.sortable;

    // Tour planner component
    const TourPlanner = () => {
        console.log('Rendering TourPlanner component');
        
        // State for days and active drag item
        const [days, setDays] = React.useState(prepareDaysData(tourData));
        const [activeId, setActiveId] = React.useState(null);
        
        // Debugging
        React.useEffect(() => {
            console.log('TourPlanner days state updated:', days.length, 'days');
        }, [days]);
        
        // Set up drag sensors
        const sensors = useSensors(
            useSensor(PointerSensor, {
                activationConstraint: {
                    distance: 5, // Minimum drag distance in pixels
                },
            }),
            useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
        );
        
        // Handle drag start
        function handleDragStart(event) {
            const { active } = event;
            console.log('Drag started for item:', active.id);
            setActiveId(active.id);
        }

        // Handle drag end
        function handleDragEnd(event) {
            const { active, over } = event;
            
            console.log('Drag ended:', active.id, over ? `over ${over.id}` : 'not over any droppable');
            
            if (!over) {
                setActiveId(null);
                return;
            }
            
            if (active.id !== over.id) {
                // Parse the IDs to extract day and segment info
                const activeIdParts = active.id.toString().split('-');
                const overIdParts = over.id.toString().split('-');
                
                console.log('Active ID parts:', activeIdParts);
                console.log('Over ID parts:', overIdParts);
                
                // Check if we're moving between days or within the same day
                if (activeIdParts[0] === overIdParts[0]) {
                    // CASE 1: Reordering within the same day
                    console.log('Reordering within the same day');
                    
                    const dayId = activeIdParts[0];
                    const dayIndex = days.findIndex(day => day.id === dayId);
                    
                    console.log('Day index:', dayIndex);
                    
                    if (dayIndex !== -1) {
                        // Find the indices of the segments we're reordering
                        const segments = [...days[dayIndex].segments];
                        const oldIndex = segments.findIndex(segment => segment.id.toString() === activeIdParts[1]);
                        const newIndex = segments.findIndex(segment => segment.id.toString() === overIdParts[1]);
                        
                        console.log('Old index:', oldIndex, 'New index:', newIndex);
                        
                        if (oldIndex !== -1 && newIndex !== -1) {
                            // Use arrayMove from DndKit to reorder the array
                            const reorderedSegments = arrayMove(segments, oldIndex, newIndex);
                            
                            // Log the reordering
                            console.log('Segments reordered:', 
                                reorderedSegments.map(s => s.id));
                            
                            // Create updated days array
                            const updatedDays = [...days];
                            updatedDays[dayIndex] = {
                                ...updatedDays[dayIndex],
                                segments: reorderedSegments
                            };
                            
                            // Update state
                            setDays(updatedDays);
                            
                            // Call API to update the segment order
                            console.log('Calling updateSegmentOrder for day offset:', days[dayIndex].offset);
                            updateSegmentOrder(tourId, days[dayIndex].offset, 
                                reorderedSegments.map(segment => segment.id));
                        }
                    }
                } else {
                    // CASE 2: Moving between days
                    console.log('Moving segment between days');
                    
                    // Find the source and destination day
                    const sourceDay = days.find(day => day.id === activeIdParts[0]);
                    const destDay = days.find(day => day.id === overIdParts[0]);

                    console.log('Source day:', sourceDay?.offset, 'Dest day:', destDay?.offset);
                    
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
                            
                            console.log('Moved segment:', movedSegment.id, 'from day', sourceDay.offset, 'to day', destDay.offset);
                            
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
                            console.log('Calling updateSegmentPosition with segment ID:', movedSegment.id, 'new offset:', destDay.offset);
                            updateSegmentPosition(tourId, movedSegment.id, destDay.offset);
                            
                            // Update the segment order for both days
                            console.log('Updating segment order for source day:', sourceDay.offset);
                            updateSegmentOrder(tourId, sourceDay.offset, 
                                updatedDays[sourceIndex].segments.map(segment => segment.id));
                            
                            console.log('Updating segment order for destination day:', destDay.offset);
                            updateSegmentOrder(tourId, destDay.offset, 
                                updatedDays[destIndex].segments.map(segment => segment.id));
                        } else {
                            console.error('Segment not found in source day!');
                        }
                    } else {
                        console.error('Source or destination day not found!');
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
                            tourId={tourId}
                        />
                    ))}
                </div>
            </DndContext>
        );
    };

    // DayColumn component
    const DayColumn = ({ day, activeId, tourId }) => {
        const handleDeleteDay = () => {
            if (confirm(`Are you sure you want to delete Day ${day.number}?`)) {
                console.log('Deleting day with offset:', day.offset);
                
                // Call the API to delete the day
                fetch(`/tours/${tourId}/day/${day.offset}`, {
                    method: 'DELETE',
                    headers: {
                        'Content-Type': 'application/json'
                    }
                })
                .then(response => {
                    console.log('Delete day response status:', response.status);
                    if (!response.ok) {
                        throw new Error(`Failed to delete day: ${response.status} ${response.statusText}`);
                    }
                    return response.json();
                })
                .then(data => {
                    console.log('Day deleted successfully:', data);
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
                        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="feather feather-trash-2">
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
        const { attributes, listeners, setNodeRef, transform, transition } = useSortable({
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
        console.log('Preparing days data from:', tourData);
        const daysData = [];
        
        // Extract days from the API response
        if (tourData && tourData.days) {
            // Sort days by offset
            const dayOffsets = Object.keys(tourData.days).map(Number).sort((a, b) => a - b);
            console.log('Day offsets:', dayOffsets);
            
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
        
        console.log('Prepared days data:', daysData.length, 'days');
        return daysData;
    }

    // Function to update segment position via API (move between days)
    function updateSegmentPosition(tourId, segmentId, newDayOffset) {
        console.log('updateSegmentPosition called with segmentId:', segmentId, 'newDayOffset:', newDayOffset);
        
        fetch(`/tours/segment/${segmentId}/move`, {
            method: 'PATCH',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                new_offset: parseInt(newDayOffset)
            })
        })
        .then(response => {
            console.log('Move segment response:', response.status);
            if (!response.ok) {
                throw new Error(`Failed to update segment position: ${response.status} ${response.statusText}`);
            }
            return response.json();
        })
        .then(data => {
            console.log('Segment position updated successfully:', data);
            // Refresh cost data after successful update
            if (typeof refreshCostData === 'function') {
                refreshCostData();
            }
        })
        .catch(error => {
            console.error('Error updating segment position:', error);
            alert('Error moving segment between days. Please try again.');
        });
    }
    
    // Function to update segment order within a day
    function updateSegmentOrder(tourId, dayOffset, segmentIds) {
        console.log('updateSegmentOrder called for day offset:', dayOffset, 'segmentIds:', segmentIds);
        
        // Filter out any undefined or null segment IDs
        const validSegmentIds = segmentIds.filter(id => id !== undefined && id !== null);
        
        if (validSegmentIds.length === 0) {
            console.warn('No valid segment IDs provided for reordering. Skipping API call.');
            return;
        }
        
        // Call the API to update segment order
        fetch(`/tours/${tourId}/day/${dayOffset}/order`, {
            method: 'PATCH',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                segment_ids: validSegmentIds
            })
        })
        .then(response => {
            console.log('Update order response status:', response.status);
            if (!response.ok) {
                throw new Error(`Failed to update segment order: ${response.status} ${response.statusText}`);
            }
            return response.json();
        })
        .then(data => {
            console.log('Segment order updated successfully:', data);
            // Refresh cost data after successful update
            if (typeof refreshCostData === 'function') {
                refreshCostData();
            }
        })
        .catch(error => {
            console.error('Error updating segment order:', error);
            alert('Error reordering segments. Please try again.');
        });
    }

    // Render the React component to the container
    console.log('Rendering TourPlanner component to container');
    ReactDOM.render(<TourPlanner />, container);
}