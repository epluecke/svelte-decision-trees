/* TREE LAYOUT COMPUTATION via d3.tree */
import * as d3 from 'd3';
import { computeShiftedLinks_Grow } from '$lib/vis/linkShifting.js';

// Parameters: hierarchy (= tree built by CART), properties.trainSamples, properties.targetValues, nodeWidth, nodeHeight
export function d3TreeLayout( hierarchy, trainSamples, targetValues, nodeWidth = 150, nodeHeight = 20 ) {

  // Compute the tree width; this approach will allow the width of the
  // SVG to scale according to the breadth (width) of the tree layout.
  const root = d3.hierarchy(hierarchy);
  const dx = nodeWidth * 1.15; // distance in x-direction between left edge of a node and left edge of its right neighbour
  // flexible height drawing
  const dy = 2.3*nodeHeight; // distance in y-direction between the top of the parent and the top of each child

  // Create a tree layout.
  const tree = d3.tree()
    .nodeSize([dx, dy])
    .separation((a,b) => a.parent == b.parent ? 1 : 1.05);

  // Sort the tree and apply the layout.
  // Is this even needed? what does it do exactly?
  // root.sort((a, b) => d3.ascending(a.data.name, b.data.name));
  tree(root);

  // Compute the extent of the tree.
  let x0 = Infinity;
  let x1 = -x0; // init as minus infinity
  root.each(d => {
    if (d.x > x1) x1 = d.x; // this will find the (position of the) rightmost node (leaf)
    if (d.x < x0) x0 = d.x; // this will find the (position of the) leftmost node (leaf)
  });

  // Compute the adjusted width of the tree.
  const width = x1 - x0 + dx ; // pos(leftmost-leaf) - post(rightmost-leaf) + the nodewidth as buffer


  console.log("HELLO FROM d3TreeLayout!");
  // console.log("root =");
  // console.log(root);  
  
  // Compute the height of the tree.
  let height;
  if (!root.data.children) { 
    // console.log("root is a leaf (currently) => tree is a single node");
    // root is a leaf => tree is a single node
    height = dy * (root.height + 1);
  }
  else { 
    // console.log("root is not a leaf (anymore) => tree has several nodes");
    // tree has more than one node
    height = dy * (root.height + 0.5);
  }
  // const dy = height / (root.height + 1); // space between the levels of the tree, for fixed height


  /* COMPUTE LINKS FOR THE DRAWING */
  const linkWidthFactor = nodeWidth / trainSamples;

  // Make array containing the ids of nodes that are connected by a link
  /* 
  const linksIds = [];
  root.links().forEach( d => 
    linksIds.push([d.source.data.id, d.target.data.id])
  ); 
  
  const links = [];
  root.links().forEach( (link) => {
    links.push({ 
        x0: link.source.x, y0: link.source.y, 
        x1: link.target.x, y1: link.target.y,
        values: link.target.data.value   
    });
  }); 
  */

  let linksShifted = computeShiftedLinks_Grow(root,targetValues,nodeHeight,linkWidthFactor);

  console.log(`treeLayout recomputed, node ids currently present: ${root.descendants().map(node => node.data.id)}`);
  console.log(root);

  return {
    root,
    linksShifted,
    x0,
    dx,
    dy,
    width,
    height,
    linkWidthFactor
  };
}