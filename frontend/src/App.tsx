import { useState } from 'react'
import {Link} from "react-router-dom"

function App() {

  return (
    
    <div className='m-5 flex h-screen justify-center items-center'>

      <div className="">
        <Link to="/kanban" className='text-3xl'>Uge Roadmap</Link>
      </div>

    </div>
    
  )
}

export default App
