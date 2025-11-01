document.addEventListener('DOMContentLoaded', () => {

    const commandInput = document.getElementById('commandInput');
    const submitBtn = document.getElementById('submitBtn');
    const resetBtn = document.getElementById('resetBtn');
    const adjListEl = document.getElementById('adjList');
    const adjMatrixEl = document.getElementById('adjMatrix');
    const feedbackMessageEl = document.getElementById('feedbackMessage');
    const graphVisEl = document.getElementById('graphVisualization');
    const themeToggleBtn = document.getElementById('theme-toggle');
    const tooltip = document.getElementById('tooltip');
    const visualAddEdgeBtn = document.getElementById('visualAddEdgeBtn');

    const lightColors = {
        edge: '#94a3b8',
        nodeBorder: '#16a34a',
        nodeBg: '#22c55e',
        nodeFont: '#ffffff',
        highlightBorder: '#166534',
        highlightBg: '#86efac'
    };
    const darkColors = {
        edge: '#a7f3d0',
        nodeBorder: '#34d399',
        nodeBg: '#065f46',
        nodeFont: '#e5ecff',
        highlightBorder: '#10b981',
        highlightBg: '#34d399'
    };

    let network = null;
    const nodes = new vis.DataSet([]);
    const edges = new vis.DataSet([]);
    let graphData = { adjacencyList: {}, adjacencyMatrix: [], degrees: {} };
    let currentGraphMode = 'directed';
    let isVisualEditMode = false;

    let introNetwork = null;
    const introNodes = new vis.DataSet([]);
    const introEdges = new vis.DataSet([]);

    class Graph {
        constructor() {
            this.adjList = new Map();
        }

        addVertex(vertex) {
            if (!this.adjList.has(vertex)) {
                this.adjList.set(vertex, []);
                return true;
            }
            return false;
        }

        removeVertex(vertex) {
            if (!this.adjList.has(vertex)) return false;
            for (const [v, edges] of this.adjList.entries()) {
                const index = edges.indexOf(vertex);
                if (index !== -1) edges.splice(index, 1);
            }
            this.adjList.delete(vertex);
            return true;
        }

        addEdge(v1, v2) {
            if (this.adjList.has(v1) && this.adjList.has(v2)) {
                if (!this.adjList.get(v1).includes(v2)) {
                    this.adjList.get(v1).push(v2);
                }
                return true;
            }
            return false;
        }

        removeEdge(v1, v2) {
            if (this.adjList.has(v1) && this.adjList.get(v1).includes(v2)) {
                const v1Edges = this.adjList.get(v1);
                const index = v1Edges.indexOf(v2);
                if (index !== -1) v1Edges.splice(index, 1);
                return true;
            }
            return false;
        }

        getAdjacencyList() {
            const list = {};
            const sortedVertices = Array.from(this.adjList.keys()).sort();
            for (const vertex of sortedVertices) {
                list[vertex] = this.adjList.get(vertex).sort();
            }
            return list;
        }

        getAdjacencyMatrix() {
            const vertices = Array.from(this.adjList.keys()).sort();
            const matrix = [];
            const header = [' '].concat(vertices);
            matrix.push(header);

            for (const v1 of vertices) {
                const row = [v1];
                for (const v2 of vertices) {
                    if (this.adjList.get(v1).includes(v2)) {
                        row.push(1);
                    } else {
                        row.push(0);
                    }
                }
                matrix.push(row);
            }
            return matrix;
        }

        getDegrees() {
            const degrees = {};
            const vertices = Array.from(this.adjList.keys());

            for (const v of vertices) {
                degrees[v] = { in: 0, out: 0 };
            }

            for (const [v, edges] of this.adjList.entries()) {
                degrees[v].out = edges.length;
                for (const edge of edges) {
                    if (degrees[edge]) {
                        degrees[edge].in += 1;
                    }
                }
            }
            return degrees;
        }
    }

    let graph = new Graph();
    graph.addVertex('A');

    function setNodesFixed(isFixed) {
        const allNodes = nodes.getIds();
        const updatedNodes = allNodes.map(nodeId => ({
            id: nodeId,
            fixed: isFixed
        }));
        nodes.update(updatedNodes);
    }

    function initializeGraphVisualization() {
        const data = { nodes, edges };
        const isDark = document.body.classList.contains('dark-theme');
        const colors = isDark ? darkColors : lightColors;

        const options = {
            layout: { improvedLayout: true },
            physics: {
                solver: 'barnesHut',
                barnesHut: {
                    gravitationalConstant: -2000,
                    centralGravity: 0.1,
                    springLength: 150,
                    springConstant: 0.05,
                    damping: 0.3,
                    avoidOverlap: 1
                },
                stabilization: {
                    enabled: true,
                    iterations: 200
                }
            },
            edges: {
                color: colors.edge,
                width: 2,
                smooth: {
                    enabled: true,
                    type: "dynamic",
                    roundness: 0.5
                },
                arrows: { to: { enabled: currentGraphMode === 'directed', scaleFactor: 0.7 } }
            },
            nodes: {
                shape: 'circle',
                font: { size: 22, color: colors.nodeFont },
                color: {
                    border: colors.nodeBorder,
                    background: colors.nodeBg,
                    highlight: {
                        border: colors.highlightBorder,
                        background: colors.highlightBg
                    }
                },
                borderWidth: 3,
                size: 25,
            },
            interaction: { dragNodes: true, dragView: true, zoomView: true, hover: true },

            manipulation: {
                enabled: false,
                addEdge: function (edgeData, callback) {
                    const edgeExists = graph.adjList.has(edgeData.from) && graph.adjList.get(edgeData.from).includes(edgeData.to);

                    if (!edgeExists) {
                        graph.addEdge(edgeData.from, edgeData.to);
                        let feedbackMsg = `Edge ${edgeData.from} → ${edgeData.to} added.`;

                        if (currentGraphMode === 'undirected' && edgeData.from !== edgeData.to) {
                            graph.addEdge(edgeData.to, edgeData.from);
                            feedbackMsg = `Edge ${edgeData.from} ↔ ${edgeData.to} added.`;
                        } else if (edgeData.from === edgeData.to) {
                            feedbackMsg = `Self-loop on ${edgeData.from} added.`;
                        }

                        showFeedback(feedbackMsg, 'success');
                        updateLocalData();

                        setTimeout(() => {
                            setNodesFixed(true);
                            syncGraph();
                            setNodesFixed(false);
                        }, 300);

                        callback(null);
                    } else {
                        showFeedback(`Edge ${edgeData.from} → ${edgeData.to} already exists.`, 'error');
                        callback(null);
                    }
                },
                addNode: false,
                deleteNode: false,
                deleteEdge: false,
                editEdge: false
            },
        };
        network = new vis.Network(graphVisEl, data, options);


        network.on('hoverNode', params => {
            const nodeId = params.node;
            const domEvent = params.event;
            const cursorX = domEvent.pageX;
            const cursorY = domEvent.pageY;

            if (nodeId && graphData.degrees[nodeId]) {
                const degrees = graphData.degrees[nodeId];
                const totalDegree = degrees.in + degrees.out;
                tooltip.innerHTML = `<strong>Vertex: ${nodeId}</strong><hr>
                                    <span>Degree: ${totalDegree}</span>
                                    <span>Indegree: ${degrees.in}</span>
                                    <span>Outdegree: ${degrees.out}</span>`;

                tooltip.style.display = 'block';
                tooltip.style.opacity = '0';

                const tooltipHeight = tooltip.offsetHeight;
                const tooltipWidth = tooltip.offsetWidth;
                const cursorOffset = 15;

                tooltip.style.left = `${cursorX - tooltipWidth / 2}px`;
                tooltip.style.top = `${cursorY - tooltipHeight - cursorOffset}px`;
                tooltip.style.opacity = '1';
            }
        });

        network.on('blurNode', () => {
            tooltip.style.opacity = '0';
            tooltip.style.display = 'none';
        });
    }

    function updateLocalData() {
        graphData = {
            adjacencyList: graph.getAdjacencyList(),
            adjacencyMatrix: graph.getAdjacencyMatrix(),
            degrees: graph.getDegrees()
        };
        updateTextViews(graphData.adjacencyList, graphData.adjacencyMatrix);
    }

    function syncGraph() {
        const adjacencyList = graphData.adjacencyList;
        const newNodes = [];
        const newEdges = [];
        const processedEdges = new Set();

        for (const vertex in adjacencyList) {
            newNodes.push({ id: vertex, label: vertex });

            for (const neighbor of adjacencyList[vertex]) {
                if (currentGraphMode === 'undirected') {
                    const isBidirectional = adjacencyList[neighbor] && adjacencyList[neighbor].includes(vertex);
                    if (isBidirectional) {
                        const edgeKey = [vertex, neighbor].sort().join('-');
                        if (processedEdges.has(edgeKey)) continue;
                        newEdges.push({
                            from: vertex,
                            to: neighbor,
                            arrows: {
                                to: { enabled: false },
                                from: { enabled: false }
                            }
                        });
                        processedEdges.add(edgeKey);
                    } else {
                        newEdges.push({ from: vertex, to: neighbor, arrows: { to: { enabled: false } } });
                    }
                } else {
                    newEdges.push({ from: vertex, to: neighbor, arrows: { to: { enabled: true, scaleFactor: 0.7 } } });
                }
            }
        }

        nodes.clear();
        edges.clear();
        nodes.add(newNodes);
        edges.add(newEdges);
    }

    function updateTextViews(list, matrix) {
        let listContent = '';
        for (const vertex in list) {
            listContent += `${vertex}: [${list[vertex].join(', ')}]\n`;
        }
        adjListEl.textContent = listContent || 'Graph is empty.';

        if (!matrix || matrix.length === 0) {
            adjMatrixEl.innerHTML = 'Graph is empty.';
            return;
        }

        const table = document.createElement('table');
        const thead = table.createTHead();
        const headerRow = thead.insertRow();
        matrix[0].forEach(headerText => {
            const th = document.createElement('th');
            th.textContent = headerText;
            headerRow.appendChild(th);
        });

        const tbody = table.createTBody();
        for (let i = 1; i < matrix.length; i++) {
            const row = tbody.insertRow();
            matrix[i].forEach((cellText, j) => {
                const cell = row.insertCell();
                cell.textContent = cellText;
                if (j === 0) {
                    cell.classList.add('matrix-header');
                } else if (cellText === 1) {
                    cell.classList.add('matrix-one');
                }
            });
        }
        adjMatrixEl.innerHTML = '';
        adjMatrixEl.appendChild(table);
    }

    function setupTabs() {
        const tabListBtn = document.getElementById('tabListBtn');
        const tabMatrixBtn = document.getElementById('tabMatrixBtn');
        const panelList = document.getElementById('tab-list');
        const panelMatrix = document.getElementById('tab-matrix');

        function activate(isList) {
            if (!tabListBtn || !tabMatrixBtn || !panelList || !panelMatrix) return;
            tabListBtn.classList.toggle('active', isList);
            tabMatrixBtn.classList.toggle('active', !isList);
            tabListBtn.setAttribute('aria-selected', String(isList));
            tabMatrixBtn.setAttribute('aria-selected', String(!isList));
            panelList.hidden = !isList;
            panelMatrix.hidden = isList;
            panelList.classList.toggle('active', isList);
            panelMatrix.classList.toggle('active', !isList);
            panelList.classList.toggle('inactive', !isList);
            panelMatrix.classList.toggle('inactive', isList);
        }

        if (tabListBtn && tabMatrixBtn) {
            tabListBtn.addEventListener('click', () => activate(true));
            tabMatrixBtn.addEventListener('click', () => activate(false));
            activate(true);
        }
    }

    function setupEduPrompt() {
        const prompt = document.getElementById('eduPrompt');
        if (!prompt) return;
        const hide = () => prompt.classList.add('hide');
        setTimeout(hide, 6000);
        document.addEventListener('click', hide, { once: true });
    }

    function showFeedback(message, type = 'success') {
        feedbackMessageEl.textContent = message;
        feedbackMessageEl.className = `feedback ${type}`;
    }

    function handleCommand() {
        stopVisualEditMode();
        const commandText = commandInput.value.trim().toUpperCase();
        if (!commandText) return;

        const parts = commandText.split(' ').filter(p => p);
        const command = parts.slice(0, 2).join(' ');
        const args = parts.slice(2);

        switch (command) {
            case 'ADD VERTEX':
                if (args.length === 1) {
                    const success = graph.addVertex(args[0]);
                    if (success) {
                        showFeedback(`Vertex ${args[0]} added.`, 'success');
                        updateLocalData();
                        syncGraph();
                    } else {
                        showFeedback(`Vertex ${args[0]} already exists.`, 'error');
                    }
                } else {
                    showFeedback('Usage: ADD VERTEX <label>', 'error');
                }
                break;

            case 'REMOVE VERTEX':
                if (args.length === 1) {
                    const success = graph.removeVertex(args[0]);
                    if (success) {
                        showFeedback(`Vertex ${args[0]} removed.`, 'success');
                        updateLocalData();
                        syncGraph();
                    } else {
                        showFeedback(`Vertex ${args[0]} not found.`, 'error');
                    }
                } else {
                    showFeedback('Usage: REMOVE VERTEX <label>', 'error');
                }
                break;

            case 'ADD EDGE':
                if (args.length === 2) {
                    const v1 = args[0];
                    const v2 = args[1];
                    const success = graph.addEdge(v1, v2);

                    if (currentGraphMode === 'undirected' && success && v1 !== v2) { // prevent duplicate self-loop
                        graph.addEdge(v2, v1);
                    }

                    if (success) {
                        showFeedback(`Edge ${v1} → ${v2} added.`, 'success');
                        updateLocalData();

                        network.selectNodes([v1, v2]);
                        setTimeout(() => {
                            setNodesFixed(true);
                            syncGraph();
                            setNodesFixed(false);
                            setTimeout(() => network.unselectAll(), 750);
                        }, 300);

                    } else {
                        showFeedback('One or both vertices not found.', 'error');
                    }
                } else {
                    showFeedback('Usage: ADD EDGE <v1> <v2>', 'error');
                }
                break;

            case 'REMOVE EDGE':
                if (args.length === 2) {
                    const success = graph.removeEdge(args[0], args[1]);
                    if (currentGraphMode === 'undirected' && success) {
                         graph.removeEdge(args[1], args[0]);
                    }
                    if (success) {
                        showFeedback(`Edge ${args[0]} → ${args[1]} removed.`, 'success');
                        updateLocalData();
                        syncGraph();
                    } else {
                        showFeedback(`Edge ${args[0]} → ${args[1]} not found.`, 'error');
                    }
                } else {
                    showFeedback('Usage: REMOVE EDGE <v1> <v2>', 'error');
                }
                break;

            default:
                showFeedback('Invalid command.', 'error');
                break;
        }
        commandInput.value = '';
    }

    function handleReset() {
        stopVisualEditMode();
        graph = new Graph();
        graph.addVertex('A');
        showFeedback('Graph has been reset.', 'success');
        updateLocalData();
        syncGraph();
    }

    function stopVisualEditMode() {
        if (isVisualEditMode) {
            if (network) {
                network.disableEditMode();
            }
            visualAddEdgeBtn.classList.remove('active');
            isVisualEditMode = false;
        }
    }

    function setupActionButtons() {
        document.getElementById('actionAddVertex').addEventListener('click', () => {
            stopVisualEditMode();
            commandInput.value = 'ADD VERTEX ';
            commandInput.focus();
        });

        document.getElementById('actionAddEdge').addEventListener('click', () => {
            stopVisualEditMode();
            commandInput.value = 'ADD EDGE ';
            commandInput.focus();
        });

        document.getElementById('actionRemoveVertex').addEventListener('click', () => {
            stopVisualEditMode();
            commandInput.value = 'REMOVE VERTEX ';
            commandInput.focus();
        });

        document.getElementById('actionRemoveEdge').addEventListener('click', () => {
            stopVisualEditMode();
            commandInput.value = 'REMOVE EDGE ';
            commandInput.focus();
        });

        commandInput.addEventListener('focus', () => {
            stopVisualEditMode();
        });
    }

    function setupVisualEditButton() {
        visualAddEdgeBtn.addEventListener('click', () => {
            isVisualEditMode = !isVisualEditMode; // Toggle state
            if (isVisualEditMode) {
                showFeedback('Drag from one node to another to create an edge.', 'success');
                network.addEdgeMode();
                visualAddEdgeBtn.classList.add('active');
            } else {
                network.disableEditMode();
                visualAddEdgeBtn.classList.remove('active');
            }
        });
    }

    function setupThemeToggle() {
        if (localStorage.getItem('theme') === 'dark') {
            document.body.classList.add('dark-theme');
            themeToggleBtn.textContent = '☀️';
        }

        themeToggleBtn.addEventListener('click', () => {
            stopVisualEditMode();
            const isDark = document.body.classList.toggle('dark-theme');
            themeToggleBtn.textContent = isDark ? '☀️' : '🌙';
            localStorage.setItem('theme', isDark ? 'dark' : 'light');

            const newColors = isDark ? darkColors : lightColors;

            if (network) {
                network.setOptions({
                    edges: {
                        color: newColors.edge
                    },
                    nodes: {
                        font: { color: newColors.nodeFont },
                        color: {
                            border: newColors.nodeBorder,
                            background: newColors.nodeBg,
                            highlight: {
                                border: newColors.highlightBorder,
                                background: newColors.highlightBg
                            }
                        }
                    }
                });
            }
        });
    }

    function setupModeToggle() {
        const directedBtn = document.getElementById('modeDirected');
        const undirectedBtn = document.getElementById('modeUndirected');

        directedBtn.addEventListener('click', () => {
            if (currentGraphMode === 'directed') return;
            stopVisualEditMode();
            currentGraphMode = 'directed';
            directedBtn.classList.add('active');
            undirectedBtn.classList.remove('active');
            handleReset();
            if (network) {
                 network.destroy();
                 initializeGraphVisualization();
                 syncGraph();
            }
        });

        undirectedBtn.addEventListener('click', () => {
            if (currentGraphMode === 'undirected') return;
            stopVisualEditMode();
            currentGraphMode = 'undirected';
            undirectedBtn.classList.add('active');
            directedBtn.classList.remove('active');
            handleReset();
            if (network) {
                 network.destroy();
                 initializeGraphVisualization();
                 syncGraph();
            }
        });
    }

    function setupHomeButton() {
        const homeBtn = document.getElementById('home-btn');
        homeBtn.addEventListener('click', () => {
            location.reload();
        });
    }


    function startApp() {
        const overlay = document.getElementById('intro-overlay');
        overlay.style.opacity = '0';

        setTimeout(() => {
            overlay.style.display = 'none';
            document.body.classList.remove('intro-active');

            initializeGraphVisualization();
            setupThemeToggle();
            updateLocalData();
            syncGraph();
            setupEduPrompt();
        }, 500);
    }

    function setupIntroVisualizer() {
        const container = document.getElementById('intro-graph-canvas');
        const data = { nodes: introNodes, edges: introEdges };
        const options = {
            interaction: {
                dragNodes: false,
                dragView: false,
                zoomView: false,
                selectable: false,
                hover: false
            },
            layout: { randomSeed: 2 },
            physics: {
                enabled: true,
                barnesHut: { gravitationalConstant: -5000, springConstant: 0.01 }
            },
            nodes: {
                shape: 'circle',
                font: { size: 22, color: '#ffffff' },
                color: { border: '#16a34a', background: '#22c55e' },
                borderWidth: 2,
                size: 20,
            },
            edges: {
                width: 2,
                color: '#16a34a'
            }
        };
        introNetwork = new vis.Network(container, data, options);
    }

    function updateIntroVisual(slideIndex) {
        const graphCanvas = document.getElementById('intro-graph-canvas');
        const adjListDisplay = document.getElementById('intro-adj-list-display');
        const adjMatrixDisplay = document.getElementById('intro-adj-matrix-display');

        graphCanvas.style.display = 'block';
        adjListDisplay.style.display = 'none';
        adjMatrixDisplay.style.display = 'none';

        introNodes.clear();
        introEdges.clear();

        const indexMap = {
            0: 0,
            1: 1,
            2: 2,
            3: 3,
            4: 7,
            5: 5,
            6: 4,
            7: 6,
            8: 8,
            9: 9,
            10: 10,
            11: 11,
            12: 12
        };

        const visualToShow = indexMap[slideIndex] || 0;

        switch(visualToShow) {
            case 1:
                introNodes.add([
                    { id: 1, label: 'A', x: -100, y: 0 },
                    { id: 2, label: 'B', x: 100, y: 0 },
                    { id: 3, label: 'C', x: 0, y: 100 }
                ]);
                introEdges.add([ { from: 1, to: 2 }, { from: 1, to: 3 } ]);
                break;
            case 2:
                introNodes.add([
                    { id: 'A', label: 'Land A' }, { id: 'B', label: 'Land B' },
                    { id: 'C', label: 'Land C' }, { id: 'D', label: 'Land D' }
                ]);
                introEdges.add([
                    { from: 'A', to: 'B' }, { from: 'A', to: 'B' }, { from: 'A', to: 'C' },
                    { from: 'A', to: 'C' }, { from: 'A', to: 'D' }, { from: 'B', to: 'D' }, { from: 'C', to: 'D' }
                ]);
                break;
            case 3:
                introNodes.add([
                    { id: 1, label: 'You' }, { id: 2, label: 'Maps' },
                    { id: 3, label: 'Social' }, { id: 4, label: 'Web' }
                ]);
                introEdges.add([
                    { from: 1, to: 2 }, { from: 1, to: 3 }, { from: 1, to: 4 }
                ]);
                break;
            case 4:
                introNodes.add([
                    { id: 1, label: 'Cities' }, { id: 2, label: 'People' },
                    { id: 3, label: 'Airports' }
                ]);
                break;
            case 5:
                introNodes.add([
                    { id: 'A', label: 'A' }, { id: 'B', label: 'B' }, { id: 'C', label: 'C' },
                    { id: 'D', label: 'D' }, { id: 'E', label: 'E' }
                ]);
                introEdges.add([
                    { from: 'A', to: 'C', arrows: 'to' },
                    { from: 'C', to: 'D', arrows: 'to', color: { color: '#dc3545', highlight: '#dc3545' } },
                    { from: 'B', to: 'D', arrows: 'to' },
                    { from: 'D', to: 'E', arrows: 'to' },
                    { from: 'E', to: 'B', arrows: 'to' }
                ]);
                break;
            case 6:
                introNodes.add([ { id: 1, label: 'A' }, { id: 2, label: 'B' } ]);
                introEdges.add([
                    { from: 1, to: 1, label: 'Self-loop' },
                    { from: 1, to: 2, label: 'Parallel' },
                    { from: 1, to: 2 }
                ]);
                break;
            case 7:
                introNodes.add([
                    { id: 'A', label: 'A' }, { id: 'B', label: 'B' }, { id: 'C', label: 'C' }
                ]);
                introEdges.add([
                    { from: 'A', to: 'B', arrows: 'to' },
                    { from: 'C', to: 'B', arrows: 'to' },
                    { from: 'B', to: 'A', arrows: 'to' }
                ]);
                break;
            case 8:
                introNodes.add([
                    { id: 1, label: 'Task A' }, { id: 2, label: 'Task B' },
                    { id: 3, label: 'Task C' }, { id: 4, label: 'Task D' }
                ]);
                introEdges.add([
                    { from: 1, to: 2, arrows: 'to' },
                    { from: 1, to: 3, arrows: 'to' },
                    { from: 2, to: 4, arrows: 'to' },
                    { from: 3, to: 4, arrows: 'to' }
                ]);
                break;
            case 9:
                graphCanvas.style.display = 'none';
                adjListDisplay.style.display = 'flex';
                return;
            case 10:
                graphCanvas.style.display = 'none';
                adjMatrixDisplay.style.display = 'flex';
                return;
            case 11:
                introNodes.add([
                    { id: 'A', label: 'A' }, { id: 'B', label: 'B' }, { id: 'C', label: 'C' },
                    { id: 'D', label: 'D' }, { id: 'E', label: 'E' }
                ]);
                introEdges.add([
                    { from: 'A', to: 'B', label: '4' }, { from: 'A', to: 'C', label: '2' },
                    { from: 'B', to: 'C', label: '1' }, { from: 'B', to: 'D', label: '5' },
                    { from: 'C', to: 'D', label: '8' }, { from: 'C', to: 'E', label: '10' },
                    { from: 'D', to: 'E', label: '2' }
                ]);
                break;
            case 12:
                introNodes.add([
                    { id: 1, label: 'You' }, { id: 2, label: 'Are' }, { id: 3, label: 'Ready!' }
                ]);
                introEdges.add([
                    { from: 1, to: 2, arrows: 'to' }, { from: 2, to: 3, arrows: 'to' }
                ]);
                break;
            default:
                introNodes.add([
                    { id: 1, label: 'Graph' }, { id: 2, label: 'Theory' },
                    { id: 3, label: 'Nodes' }, { id: 4, label: 'Edges' }
                ]);
                introEdges.add([
                    { from: 1, to: 2 }, { from: 1, to: 3 },
                    { from: 2, to: 4 }, { from: 3, to: 4 }
                ]);
                break;
        }
    }

    function setupIntro() {
        const slides = document.querySelectorAll('.intro-slide');
        const prevBtn = document.getElementById('introPrev');
        const nextBtn = document.getElementById('introNext');
        const skipBtn = document.getElementById('introSkip');
        const topicItems = document.querySelectorAll('.topic-item');
        const topicsMenu = document.getElementById('topicsMenu');
        const topicsMenuBtn = document.getElementById('topicsMenuBtn');
        const closeMenuBtn = document.getElementById('closeMenuBtn');
        let currentSlide = 0;
        const finalSlide = slides.length - 1;

        function openMenu() {
            if (topicsMenu) topicsMenu.classList.add('open');
        }

        function closeMenu() {
            if (topicsMenu) topicsMenu.classList.remove('open');
        }

        function updateTopicNav() {
            topicItems.forEach((item) => {
                const itemSlide = parseInt(item.getAttribute('data-slide'), 10);
                if (itemSlide === currentSlide) {
                    item.classList.add('active');
                } else {
                    item.classList.remove('active');
                }
            });
        }

        function showSlide(index) {
            slides[currentSlide].classList.remove('slide-active');
            currentSlide = index;
            slides[currentSlide].classList.add('slide-active');
            updateIntroVisual(currentSlide);
            updateTopicNav();

            prevBtn.style.display = currentSlide === 0 ? 'none' : 'inline-block';

            if (currentSlide === finalSlide) {
                nextBtn.textContent = 'Start Visualizing!';
                skipBtn.style.display = 'none';
            } else {
                nextBtn.textContent = 'Next';
                skipBtn.style.display = 'inline-block';
            }
        }

        nextBtn.addEventListener('click', () => {
            if (currentSlide === finalSlide) {
                startApp();
            } else {
                showSlide(currentSlide + 1);
            }
        });

        prevBtn.addEventListener('click', () => {
            if (currentSlide > 0) {
                showSlide(currentSlide - 1);
            }
        });

        skipBtn.addEventListener('click', () => {
            startApp();
        });


        if (topicsMenuBtn) topicsMenuBtn.addEventListener('click', openMenu);
        if (closeMenuBtn) closeMenuBtn.addEventListener('click', closeMenu);


        topicItems.forEach((item) => {
            item.addEventListener('click', () => {
                const slideIndex = parseInt(item.getAttribute('data-slide'), 10);
                showSlide(slideIndex);
                closeMenu();
            });
        });

        setupIntroVisualizer();
        showSlide(0);
    }

    submitBtn.addEventListener('click', handleCommand);
    resetBtn.addEventListener('click', handleReset);
    commandInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') handleCommand();
    });
    setupActionButtons();
    setupModeToggle();
    setupHomeButton();
    setupVisualEditButton();
    setupTabs();

    setupIntro();

});
