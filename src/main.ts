import { createEditor } from './editor/createEditor'
import { requireElement } from './ui/requireElement'
import './style.css'

createEditor(requireElement(document, '#app', HTMLElement))
