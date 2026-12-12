import {EditorState} from '@codemirror/state';
import {EditorView,keymap,lineNumbers,highlightActiveLine,highlightActiveLineGutter} from '@codemirror/view';
import {history,defaultKeymap,historyKeymap,indentWithTab} from '@codemirror/commands';
import {cpp} from '@codemirror/lang-cpp';
import {bracketMatching,syntaxHighlighting,HighlightStyle,indentUnit} from '@codemirror/language';
import {closeBrackets,closeBracketsKeymap} from '@codemirror/autocomplete';
import {tags} from '@lezer/highlight';

const style = HighlightStyle.define([
  {tag:tags.comment,color:'#95ad9d'},
  {tag:[tags.keyword,tags.controlKeyword],color:'#efaff3'},
  {tag:tags.typeName,color:'#74dcf0'},
  {tag:tags.function(tags.variableName),color:'#f9ce87'},
  {tag:tags.variableName,color:'#aad8ff'},
  {tag:tags.number,color:'#ffb48c'},
]);

export function createEditor(parent, update, run) {
  const extensions = [
    cpp(), history(), lineNumbers(), highlightActiveLine(), highlightActiveLineGutter(),
    syntaxHighlighting(style), bracketMatching(), closeBrackets(), indentUnit.of('  '),
    EditorView.contentAttributes.of({'aria-label':'Программа Arduino C++',autocapitalize:'off',spellcheck:'false'}),
    EditorView.theme({'&':{color:'#e4eef7'},'.cm-content':{caretColor:'#d0f774'}},{dark:true}),
    keymap.of([{key:'Mod-Enter',run:()=>{run();return true;}},...closeBracketsKeymap,...defaultKeymap,...historyKeymap,indentWithTab]),
    EditorView.updateListener.of(view=>{if(view.docChanged) update(view.state.doc.toString());}),
  ];
  const view = new EditorView({parent,extensions});
  return {
    load:doc=>view.setState(EditorState.create({doc,extensions})),
    point(from,to) {
      view.dispatch({selection:{anchor:from,head:to},effects:EditorView.scrollIntoView(from,{y:'center'})});
      view.focus();
    },
  };
}
