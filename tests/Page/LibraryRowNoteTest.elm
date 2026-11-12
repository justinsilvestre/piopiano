module Page.LibraryRowNoteTest exposing (suite)

import Assistant.Status exposing (Purpose(..), Status(..))
import Expect
import Page.LibraryRowNote as RowNote exposing (Note(..))
import Test exposing (Test, describe, test)


noteFor : Bool -> Maybe Status -> Bool -> Note
noteFor assistantReady status hasFilledDetails =
    RowNote.which { assistantReady = assistantReady, status = status, hasFilledDetails = hasFilledDetails }


suite : Test
suite =
    describe "Page.LibraryRowNote"
        [ describe "which"
            [ test "says the assistant is filling in while it reads the file" <|
                \_ -> noteFor True (Just (Reading FillIn)) False |> Expect.equal Filling
            , test "offers a retry when filling in failed and the assistant is ready" <|
                \_ -> noteFor True (Just (Failed FillIn)) False |> Expect.equal (CouldNotFill { canRetry = True })
            , test "offers no retry when filling in failed and the assistant is not ready" <|
                \_ -> noteFor False (Just (Failed FillIn)) False |> Expect.equal (CouldNotFill { canRetry = False })
            , test "asks for a review when details were filled in and nothing else is going on" <|
                \_ -> noteFor True Nothing True |> Expect.equal NeedsReview
            , test "shows the progress over the review while filling in" <|
                \_ -> noteFor True (Just (Reading FillIn)) True |> Expect.equal Filling
            , test "says nothing when there is nothing to report" <|
                \_ -> noteFor True Nothing False |> Expect.equal NoNote
            , test "ignores a failed question put to the assistant while editing" <|
                \_ -> noteFor True (Just (Failed Propose)) False |> Expect.equal NoNote
            ]
        ]
