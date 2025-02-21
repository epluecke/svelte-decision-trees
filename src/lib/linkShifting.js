/* HELPER FUNCTIONS FOR SHIFTING LINKS IN X-DIRECTION */
  
/* parameter: node (node Object)
 * returns: a dict Object with the classNames as keys and the shift amount 
 * (ignoring the linkWidthFactor) for the part of the link representing the 
 * respective class.
 */
// NOTE: the resulting array also contains shift values for the root as the 
// target node, but this is never used, since the root does not have a parent.
const shiftLinksAtTarget = ( node, classNames ) => { 

  let shifts = new Object();

  shifts[classNames[0]] = (node.data.classDistribution[classNames[0]] - node.data.numSamples)/ 2;
  // first (leftmost) link is shifted to the right by half its width; for all others
  // the shift amount is computed as the shift amount of the previous (left "neighbour") 
  // link plus half the width of the previous link (left "neighbour") plus half its own width
  for (let k = 1; k < classNames.length; k++) {
    shifts[classNames[k]] = shifts[classNames[k-1]] + (
                              node.data.classDistribution[classNames[k]] 
                              + node.data.classDistribution[classNames[k-1]]
                            ) / 2;
  }
  return shifts;
};

/* parameter: node (node Object)
 * returns: an Object that is a nested dict, with classNames as first-level keys, 
 * ids of the node's children as second-level keys, and the shift amount 
 * (ignoring the linkWidthFactor) for the respective parts of the links as values.
 */
const shiftLinksAtSource = ( node, classNames ) => {

  let shifts = new Object();
  const children = node.children;
  const m = children.length;

  for (let i = 0; i < classNames.length; i++) {
    shifts[classNames[i]] = new Object();
    for (let j = 0; j < children.length; j++) {
      if (i === 0 && j === 0) {
        shifts[classNames[i]][children[j].data.id] = (
            children[j].data.classDistribution[classNames[i]] 
            - node.data.numSamples
            ) / 2;
      }
      // else: i > 0 || j > 0
      else if (j === 0) { // && i > 0
        shifts[classNames[i]][children[j].data.id] = 
            shifts[classNames[i-1]][children[m-1].data.id] + (
              children[m-1].data.classDistribution[classNames[i-1]]
              + children[0].data.classDistribution[classNames[i]]
            ) / 2;
      }
      else { // j > 0 
        shifts[classNames[i]][children[j].data.id] = 
            shifts[classNames[i]][children[j-1].data.id] + (
              children[j-1].data.classDistribution[classNames[i]]
              + children[j].data.classDistribution[classNames[i]]
            ) / 2;
      }
    }    
  }
  return shifts;
};

/*
 * Make new Array that contains the links split by class, with partial data for 
 * source and target nodes (only what is needed for the visualisation), and shifted 
 * x-coordinates (such that the links do not overlap at their start and end points).
 */  
export const computeShiftedLinks = ( root, classNames, linkWidthFactor ) => {
  const linksShifted = [];
  root.links().forEach( (link) => {
    classNames.forEach( (cn) => {
      linksShifted.push({ 
        // source coordinates, shifted x
        x0: link.source.x 
            + linkWidthFactor *
              shiftLinksAtSource(link.source,classNames)[cn][link.target.data.id], 
        y0: link.source.y, 
        // target coordinates, shifted x
        x1: link.target.x 
            + linkWidthFactor *
              shiftLinksAtTarget(link.target,classNames)[cn], 
        y1: link.target.y,
        // associated class label
        classLabel: cn,
        // link width -- classDistribution: {class0: value0, class1: value1, class2: value2, ...}
        value: link.target.data.classDistribution[cn], 
        // partial data from source node
        /* source: {
          feature: link.source.data.feature,
          featureType: link.source.data.featureType,
          threshold: link.source.data.threshold,
          classLabel: link.source.data.classLabel,
          numSamples: link.source.data.numSamples
        }, */
        // split / decision made in source node of this link
        decisionInSource: `${link.source.data.feature}` 
          + (
            link.source.data.featureType === "categorical"?
              ` = ${link.source.data.threshold[link.source.children.findIndex((d) => d === link.target)]}` //d.children.findIndex((c) => c == link.target)
              : ( // if condition below is true, link.target is first/left child of link.source
                  link.source.children.findIndex((d) => d === link.target) === 0 ? " ≤ " : " > "
                ) + `${link.source.data.threshold}`
          )
        /* // partial data from target node
        target: {
          feature: link.target.data.feature,
          featureType: link.target.data.featureType,
          threshold: link.target.data.threshold,
          classLabel: link.target.data.classLabel,
          numSamples: link.target.data.numSamples
        } */
      });
    }
    );  
  });
  return linksShifted;
};

/*
 * Second Version of the above method: Does almost the same -- also splits links by class
 * and assigns x-coordinates in the same way -- but y-coordinates are assigned differently,
 * namely in such a way that links start/end at the boundary of their source/target node.
 */  
export const computeShiftedLinks_Grow = ( root, classNames, nodeHeight, linkWidthFactor ) => {
  const linksShifted = [];
  root.links().forEach( (link) => {
    classNames.forEach( (cn) => {
      linksShifted.push({ 
        // source coordinates, shifted x
        x0: link.source.x 
            + linkWidthFactor *
              shiftLinksAtSource(link.source,classNames)[cn][link.target.data.id], 
        y0: link.source.y + nodeHeight, 
        // target coordinates, shifted x
        x1: link.target.x 
            + linkWidthFactor *
              shiftLinksAtTarget(link.target,classNames)[cn], 
        y1: link.target.y,
        // associated class label
        classLabel: cn,
        // link width -- classDistribution: {class0: value0, class1: value1, class2: value2, ...}
        value: link.target.data.classDistribution[cn], 
        // partial data from source node
        /* source: {
          feature: link.source.data.feature,
          featureType: link.source.data.featureType,
          threshold: link.source.data.threshold,
          classLabel: link.source.data.classLabel,
          numSamples: link.source.data.numSamples
        }, */
        // split / decision made in source node of this link
        decisionInSource: `${link.source.data.feature}` 
          + (
            link.source.data.featureType === "categorical"?
              ` = ${link.source.data.threshold[link.source.children.findIndex((d) => d === link.target)]}` //d.children.findIndex((c) => c == link.target)
              : ( // if condition below is true, link.target is first/left child of link.source
                  link.source.children.findIndex((d) => d === link.target) === 0 ? " ≤ " : " > "
                ) + `${link.source.data.threshold}`
          )
        /* // partial data from target node
        target: {
          feature: link.target.data.feature,
          featureType: link.target.data.featureType,
          threshold: link.target.data.threshold,
          classLabel: link.target.data.classLabel,
          numSamples: link.target.data.numSamples
        } */
      });
    }
    );  
  });
  return linksShifted;
};