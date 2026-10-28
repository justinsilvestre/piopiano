module Route exposing (Route(..), fromUrl)

{-| The screens of the app and the URL paths that reach them.
-}

import Url exposing (Url)
import Url.Parser as Parser exposing ((</>), Parser)


type Route
    = LibraryRoute
    | PieceRoute String
    | SettingsRoute
    | NotFoundRoute


fromUrl : Url -> Route
fromUrl url =
    Parser.parse parser url |> Maybe.withDefault NotFoundRoute


parser : Parser (Route -> a) a
parser =
    Parser.oneOf
        [ Parser.map LibraryRoute Parser.top
        , Parser.map PieceRoute (Parser.s "piece" </> Parser.string)
        , Parser.map SettingsRoute (Parser.s "settings")
        ]
