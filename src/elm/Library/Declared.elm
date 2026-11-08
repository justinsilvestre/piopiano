module Library.Declared exposing (Creator, Credit, Declared, decoder, none)

{-| The text a score file declares about itself: its titles, the people it names, its rights line,
and the words printed on its pages. It never includes the notes.
-}

import Json.Decode as Decode exposing (Decoder)


type alias Declared =
    { workTitle : String
    , workNumber : String
    , movementTitle : String
    , movementNumber : String
    , creators : List Creator
    , rights : List String
    , credits : List Credit
    }


{-| A person the file names, with their role, such as "composer" or "arranger", or an empty role.
-}
type alias Creator =
    { role : String
    , name : String
    }


{-| A block of text printed on a page. `types` holds the roles the file states for it, such as
"title" or "composer". `defaultY` grows towards the top of the page.
-}
type alias Credit =
    { types : List String
    , lines : List String
    , fontSize : Maybe Float
    , justify : Maybe String
    , defaultY : Maybe Float
    , page : Int
    }


none : Declared
none =
    { workTitle = "", workNumber = "", movementTitle = "", movementNumber = "", creators = [], rights = [], credits = [] }


decoder : Decoder Declared
decoder =
    Decode.map7 Declared
        (Decode.field "workTitle" Decode.string)
        (Decode.field "workNumber" Decode.string)
        (Decode.field "movementTitle" Decode.string)
        (Decode.field "movementNumber" Decode.string)
        (Decode.field "creators" (Decode.list creatorDecoder))
        (Decode.field "rights" (Decode.list Decode.string))
        (Decode.field "credits" (Decode.list creditDecoder))


creatorDecoder : Decoder Creator
creatorDecoder =
    Decode.map2 Creator
        (Decode.field "type" Decode.string)
        (Decode.field "text" Decode.string)


creditDecoder : Decoder Credit
creditDecoder =
    Decode.map6 Credit
        (Decode.field "types" (Decode.list Decode.string))
        (Decode.field "lines" (Decode.list Decode.string))
        (Decode.field "fontSize" (Decode.nullable Decode.float))
        (Decode.field "justify" (Decode.nullable Decode.string))
        (Decode.field "defaultY" (Decode.nullable Decode.float))
        (Decode.field "page" Decode.int)
